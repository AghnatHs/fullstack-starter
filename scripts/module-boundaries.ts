import { readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { dirname, extname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { API, ModuleKind, ModuleResolutionKind, ScriptKind } from 'typescript/async';
import type { ModuleResolver } from 'typescript/async';
import {
  isCallExpression,
  isExportDeclaration,
  isExternalModuleReference,
  isIdentifier,
  isImportDeclaration,
  isImportTypeNode,
  isLiteralTypeNode,
  isNamespaceExport,
  isNoSubstitutionTemplateLiteral,
  isStringLiteral,
  SyntaxKind,
} from 'typescript/ast';
import type { Node } from 'typescript/ast';
import { serverFS } from 'typescript/fs';
import type { FileSystemCallbacks, FileSystemEntries } from 'typescript/fs';
import type { RawCompilerOptions, ResolutionMode } from 'typescript/proto';
import type { ModuleEdges } from './module-boundaries.config';
import { moduleApplications, moduleEdges } from './module-boundaries.config';

const sourceExtensions = new Set(['.cjs', '.cts', '.js', '.jsx', '.mjs', '.mts', '.ts', '.tsx']);
const ignoredDirectories = new Set(['.git', 'coverage', 'dist', 'node_modules']);
const migrationsDirectory = join('packages', 'db', 'migrations');

type WorkspaceManifest = {
  workspaces?: string[] | { packages?: string[] };
};

function canonicalPath(path: string): string {
  const absolute = resolve(path);
  try {
    return realpathSync(absolute);
  } catch {
    return absolute;
  }
}

function loadWorkspaces(rootDirectory: string): Map<string, string> {
  let manifest: WorkspaceManifest | undefined;
  try {
    manifest = JSON.parse(readFileSync(resolve(rootDirectory, 'package.json'), 'utf8')) as
      WorkspaceManifest | undefined;
  } catch {
    manifest = undefined;
  }
  const patterns = Array.isArray(manifest?.workspaces)
    ? manifest.workspaces
    : (manifest?.workspaces?.packages ?? []);
  const workspaces = new Map<string, string>();
  for (const pattern of patterns) {
    for (const relativeFile of new Bun.Glob(`${pattern}/package.json`).scanSync({
      cwd: rootDirectory,
    })) {
      const file = resolve(rootDirectory, relativeFile);
      try {
        const workspace = JSON.parse(readFileSync(file, 'utf8')) as { name?: string } | undefined;
        if (workspace?.name) workspaces.set(workspace.name, dirname(file));
      } catch {
        // A malformed workspace manifest cannot name a package.
      }
    }
  }
  return workspaces;
}

// Let TypeScript interpret workspace exports/imports without depending on installed symlinks.
function workspacePath(workspaces: ReadonlyMap<string, string>, path: string): string {
  const normalized = path.split(sep).join('/');
  const marker = '/node_modules/';
  const offset = normalized.lastIndexOf(marker);
  if (offset === -1) return path;
  const suffix = normalized.slice(offset + marker.length);
  for (const [name, directory] of workspaces) {
    if (suffix === name || suffix.startsWith(`${name}/`)) {
      return resolve(directory, suffix.slice(name.length + 1));
    }
  }
  return path;
}

function createFileSystem(workspaces: ReadonlyMap<string, string>): FileSystemCallbacks {
  function directoryExists(path: string): boolean {
    try {
      if (statSync(workspacePath(workspaces, path)).isDirectory()) return true;
    } catch {
      // Fall through to synthetic workspace directories.
    }
    const normalized = path.split(sep).join('/');
    if (normalized.endsWith('/node_modules')) return workspaces.size > 0;
    const scope = normalized.split('/node_modules/').at(-1);
    return (
      scope !== undefined && [...workspaces.keys()].some((name) => name.startsWith(`${scope}/`))
    );
  }

  return {
    directoryExists,
    fileExists(path: string): boolean {
      try {
        return statSync(workspacePath(workspaces, path)).isFile();
      } catch {
        return false;
      }
    },
    getAccessibleEntries(path: string): FileSystemEntries {
      const files = new Set<string>();
      const directories = new Set<string>();
      const symlinks = new Set<string>();
      const mapped = workspacePath(workspaces, path);
      try {
        for (const entry of readdirSync(mapped, { withFileTypes: true })) {
          if (entry.isSymbolicLink()) {
            symlinks.add(entry.name);
            let targetIsDirectory = false;
            try {
              targetIsDirectory = statSync(join(mapped, entry.name)).isDirectory();
            } catch {
              // A broken symbolic link is not a directory.
            }
            (targetIsDirectory ? directories : files).add(entry.name);
          } else if (entry.isDirectory()) {
            directories.add(entry.name);
          } else {
            files.add(entry.name);
          }
        }
      } catch {
        // Synthetic workspace directories do not exist on disk.
      }

      const normalized = path.split(sep).join('/').replace(/\/+$/, '');
      if (normalized.endsWith('/node_modules')) {
        for (const name of workspaces.keys()) {
          directories.add(name.includes('/') ? name.slice(0, name.indexOf('/')) : name);
        }
      }
      const marker = '/node_modules/';
      const offset = normalized.lastIndexOf(marker);
      if (offset !== -1) {
        const scope = normalized.slice(offset + marker.length);
        for (const name of workspaces.keys()) {
          if (!name.startsWith(`${scope}/`)) continue;
          const segment = name.slice(scope.length + 1).split('/')[0];
          if (segment) directories.add(segment);
        }
      }
      return {
        files: [...files],
        directories: [...directories],
        symlinks: symlinks.size > 0 ? [...symlinks] : undefined,
      };
    },
    readFile(path: string): string | undefined {
      try {
        const content = readFileSync(workspacePath(workspaces, path), 'utf8');
        return content.charCodeAt(0) === 0xfeff ? content.slice(1) : content;
      } catch {
        return undefined;
      }
    },
    realpath(path: string): string {
      return canonicalPath(workspacePath(workspaces, path));
    },
    stat(path: string) {
      try {
        const value = statSync(workspacePath(workspaces, path));
        return { mode: value.mode, size: value.size, mtime: value.mtime };
      } catch {
        if (!directoryExists(path)) return undefined;
        return { mode: 0o040755, size: 0, mtime: new Date(0) };
      }
    },
    writeFile: serverFS.noop,
    removeFile: serverFS.noop,
  };
}

function createResolver(rootDirectory: string, api: API, workspaces: ReadonlyMap<string, string>) {
  const resolvers = new Map<string, Promise<ModuleResolver>>();

  function findConfigFile(directory: string): string | undefined {
    let current = resolve(directory);
    for (;;) {
      const candidate = join(current, 'tsconfig.json');
      try {
        if (statSync(candidate).isFile()) return candidate;
      } catch {
        // Keep searching parent directories.
      }
      const parent = dirname(current);
      if (parent === current) return undefined;
      current = parent;
    }
  }

  async function createModuleResolver(configFile: string | undefined): Promise<ModuleResolver> {
    const defaults: RawCompilerOptions = {
      module: ModuleKind.ESNext,
      moduleResolution: ModuleResolutionKind.Bundler,
      allowJs: true,
    };
    let options: RawCompilerOptions = defaults;
    if (configFile) {
      const parsed = await api.parseConfigFile(configFile);
      options = { ...defaults, ...parsed.options };
    }
    return api.createModuleResolver(options);
  }

  function resolverFor(filename: string): Promise<ModuleResolver> {
    const configFile = findConfigFile(dirname(filename));
    const key = configFile ?? rootDirectory;
    let resolver = resolvers.get(key);
    if (!resolver) {
      resolver = createModuleResolver(configFile);
      resolvers.set(key, resolver);
    }
    return resolver;
  }

  async function resolveImport(
    specifier: string,
    filename: string,
    resolutionMode: ResolutionMode = ModuleKind.ESNext,
  ): Promise<string | undefined> {
    const resolver = await resolverFor(filename);
    const directory = dirname(filename);
    const result = await resolver.resolveModuleName(specifier, directory, resolutionMode);
    if (result.resolvedModule) {
      return canonicalPath(workspacePath(workspaces, result.resolvedModule.resolvedFileName));
    }

    // Even a non-exported workspace subpath must not bypass server-only boundaries.
    for (const [name, directoryPath] of workspaces) {
      if (!specifier.startsWith(`${name}/`)) continue;
      const target = resolve(directoryPath, specifier.slice(name.length + 1));
      const fallback = await resolver.resolveModuleName(target, directory, resolutionMode);
      if (fallback.resolvedModule) {
        return canonicalPath(workspacePath(workspaces, fallback.resolvedModule.resolvedFileName));
      }
    }
    return undefined;
  }

  async function dispose(): Promise<void> {
    const pending = [...resolvers.values()];
    resolvers.clear();
    const settled = await Promise.allSettled(pending);
    for (const item of settled) {
      if (item.status === 'fulfilled') await item.value.dispose();
    }
  }

  return { resolveImport, dispose };
}

type ModuleLayer = 'domain' | 'feature' | 'index' | 'routes';

type SourceLocation = {
  application?: string;
  businessModule?: string;
  layer?: ModuleLayer;
  publicEntry: boolean;
  infrastructure: boolean;
  database: boolean;
  shared: boolean;
};

function location(rootDirectory: string, filename: string): SourceLocation {
  const path = relative(rootDirectory, filename);
  if (isAbsolute(path) || path === '..' || path.startsWith(`..${sep}`)) {
    return { publicEntry: false, infrastructure: false, database: false, shared: false };
  }
  const segments = path.split(sep);
  const application = segments[0] === 'apps' ? segments[1] : undefined;
  const businessModule =
    (application === 'api' || application === 'web') &&
    segments[2] === 'src' &&
    segments[3] === 'module' &&
    segments[4]
      ? segments[4]
      : undefined;
  const moduleFile = businessModule ? segments.slice(5).join('/') : '';
  const layer: ModuleLayer | undefined =
    moduleFile === 'routes.ts'
      ? 'routes'
      : moduleFile === 'index.ts'
        ? 'index'
        : moduleFile.startsWith('domain/')
          ? 'domain'
          : moduleFile.startsWith('features/')
            ? 'feature'
            : undefined;
  return {
    application,
    businessModule,
    layer,
    publicEntry:
      businessModule !== undefined && segments.length === 6 && segments[5] === 'index.ts',
    infrastructure:
      segments[2] === 'src' && (segments[3] === 'lib' || segments[3] === 'middleware'),
    database: segments[0] === 'packages' && segments[1] === 'db',
    shared: segments[0] === 'packages' && segments[1] === 'shared',
  };
}

function literalValue(node: Node | undefined): string | undefined {
  if (!node) return undefined;
  if (isStringLiteral(node) || isNoSubstitutionTemplateLiteral(node)) return node.text;
  if (isLiteralTypeNode(node)) return literalValue(node.literal);
  return undefined;
}

export type BoundaryRule =
  | 'apiWeb'
  | 'explicitExports'
  | 'infrastructure'
  | 'moduleEdge'
  | 'moduleLayering'
  | 'publicEntry'
  | 'sharedClientSafe'
  | 'webServerOnly';

export type BoundaryViolation = {
  column: number;
  file: string;
  line: number;
  message: string;
  rule: BoundaryRule;
};

const messages: Record<BoundaryRule, (module?: string) => string> = {
  publicEntry: (module) =>
    `Import ${module ?? 'a business module'} through its public index.ts, not an implementation file.`,
  explicitExports: () => 'Module public indexes must use explicit named exports, not export *.',
  infrastructure: () => 'Technical lib/ and middleware/ must not depend on business modules.',
  moduleEdge: (edge) => `Declare the module dependency ${edge} in module-boundaries.config.ts.`,
  moduleLayering: () =>
    'Respect module layering: routes -> features -> domain. Domain code must not import routes, features, the public index, database, or another module; features and routes must not import the public index.',
  webServerOnly: () =>
    'Web code must not import API or database code. Database access belongs in apps/api.',
  apiWeb: () => 'API code must not import web code.',
  sharedClientSafe: () => 'Shared contracts must remain client-safe: no app or database imports.',
};

function scriptKind(filename: string): ScriptKind {
  switch (extname(filename).toLowerCase()) {
    case '.cjs':
    case '.js':
    case '.mjs':
      return ScriptKind.JS;
    case '.jsx':
      return ScriptKind.JSX;
    case '.tsx':
      return ScriptKind.TSX;
    default:
      return ScriptKind.TS;
  }
}

function walk(rootDirectory: string): string[] {
  const files: string[] = [];

  function visit(directory: string) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        const path = join(directory, entry.name);
        if (ignoredDirectories.has(entry.name)) continue;
        if (relative(rootDirectory, path) === migrationsDirectory) continue;
        visit(path);
      } else if (sourceExtensions.has(extname(entry.name))) {
        files.push(join(directory, entry.name));
      }
    }
  }

  visit(rootDirectory);
  return files;
}

export function validateModuleEdges(rootDirectory: string, edges: ModuleEdges): string[] {
  const errors: string[] = [];
  for (const application of moduleApplications) {
    const graph = edges[application];
    const modules = new Set<string>();
    try {
      for (const entry of readdirSync(join(rootDirectory, 'apps', application, 'src', 'module'), {
        withFileTypes: true,
      })) {
        if (entry.isDirectory()) modules.add(entry.name);
      }
    } catch {
      // An application without a module directory has no modules to declare.
    }
    for (const name of modules) {
      if (!Object.hasOwn(graph, name)) {
        errors.push(`${application}: missing module declaration "${name}".`);
      }
    }

    const visiting = new Set<string>();
    const visited = new Set<string>();
    function visit(name: string) {
      if (visiting.has(name)) {
        const path = [...visiting];
        const cycle = path.slice(path.indexOf(name));
        cycle.push(name);
        errors.push(`${application}: module dependency cycle: ${cycle.join(' -> ')}.`);
        return;
      }
      if (visited.has(name)) return;
      const targets = graph[name];
      if (!targets?.length) {
        visited.add(name);
        return;
      }
      visiting.add(name);
      const uniqueTargets = new Set(targets);
      if (uniqueTargets.size !== targets.length) {
        errors.push(`${application}: module "${name}" repeats a dependency.`);
      }
      for (const target of uniqueTargets) {
        if (target === name) {
          errors.push(`${application}: module "${name}" depends on itself.`);
        } else if (!Object.hasOwn(graph, target)) {
          errors.push(`${application}: module "${name}" depends on undeclared module "${target}".`);
        } else {
          visit(target);
        }
      }
      visiting.delete(name);
      visited.add(name);
    }

    for (const name of Object.keys(graph)) {
      if (!modules.has(name)) errors.push(`${application}: module "${name}" has no directory.`);
      visit(name);
    }
  }
  return errors;
}

function isForbiddenDomainSpecifier(specifier: string): boolean {
  return (
    specifier === 'hono' ||
    specifier.startsWith('hono/') ||
    specifier === 'drizzle-orm' ||
    specifier.startsWith('drizzle-orm/') ||
    specifier === '@starter/db' ||
    specifier.startsWith('@starter/db/') ||
    specifier.startsWith('@aws-sdk/')
  );
}

function violatesDomainLayer(
  rootDirectory: string,
  targetFile: string,
  source: SourceLocation,
  target: SourceLocation,
): boolean {
  if (target.database) return true;
  if (target.infrastructure) {
    return (
      relative(rootDirectory, targetFile).split(sep).join('/') !== 'apps/api/src/lib/errors.ts'
    );
  }
  if (target.businessModule) {
    if (target.businessModule !== source.businessModule) return true;
    return target.layer !== 'domain';
  }
  return false;
}

export type ModuleBoundaryChecker = {
  dispose(): Promise<void>;
  lintFiles(files?: readonly string[]): Promise<BoundaryViolation[]>;
  lintText(filename: string, code: string): Promise<BoundaryViolation[]>;
};

export function createModuleBoundaryChecker(
  rootDirectory: string,
  edges: ModuleEdges,
): ModuleBoundaryChecker {
  const root = canonicalPath(rootDirectory);
  const workspaces = loadWorkspaces(root);
  const api = new API({ cwd: root, fs: createFileSystem(workspaces) });
  const resolver = createResolver(root, api, workspaces);

  async function lintText(filename: string, code: string): Promise<BoundaryViolation[]> {
    const path = canonicalPath(filename);
    const source = location(root, path);
    const retained = await api.createSourceFile(path, code, { scriptKind: scriptKind(path) });
    try {
      const sourceFile = retained.sourceFile;
      const violations: BoundaryViolation[] = [];

      function report(node: Node, rule: BoundaryRule, module?: string) {
        const position = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
        violations.push({
          column: position.character + 1,
          file: path,
          line: position.line + 1,
          message: messages[rule](module),
          rule,
        });
      }

      type PendingAction =
        | {
            kind: 'check';
            node: Node;
            specifierNode: Node | undefined;
            resolutionMode?: ResolutionMode;
          }
        | { kind: 'explicitExports'; node: Node };
      const actions: PendingAction[] = [];

      async function check(
        node: Node,
        specifierNode: Node | undefined,
        resolutionMode?: ResolutionMode,
      ) {
        const specifier = literalValue(specifierNode);
        if (specifier === undefined) return;
        if (
          source.application === 'api' &&
          source.layer === 'domain' &&
          isForbiddenDomainSpecifier(specifier)
        ) {
          report(node, 'moduleLayering');
          return;
        }
        const targetFile = await resolver.resolveImport(specifier, path, resolutionMode);
        if (!targetFile) return;
        const target = location(root, targetFile);
        if (source.application === 'web' && (target.application === 'api' || target.database)) {
          report(node, 'webServerOnly');
        } else if (source.application === 'api' && target.application === 'web') {
          report(node, 'apiWeb');
        } else if (source.shared && (target.application || target.database)) {
          report(node, 'sharedClientSafe');
        } else if (
          source.infrastructure &&
          target.businessModule &&
          source.application === target.application
        ) {
          report(node, 'infrastructure');
        } else if (
          source.application === 'api' &&
          source.layer === 'domain' &&
          violatesDomainLayer(root, targetFile, source, target)
        ) {
          report(node, 'moduleLayering');
        } else if (
          source.application === 'api' &&
          source.layer === 'feature' &&
          target.application === 'api' &&
          target.businessModule === source.businessModule &&
          (target.layer === 'index' || target.layer === 'routes')
        ) {
          report(node, 'moduleLayering');
        } else if (
          source.application === 'api' &&
          source.layer === 'routes' &&
          target.application === 'api' &&
          target.businessModule === source.businessModule &&
          target.layer === 'index'
        ) {
          report(node, 'moduleLayering');
        } else if (
          target.businessModule &&
          (target.application !== source.application ||
            target.businessModule !== source.businessModule)
        ) {
          if (!target.publicEntry) {
            report(
              node,
              'publicEntry',
              `apps/${target.application}/src/module/${target.businessModule}`,
            );
          } else if (
            source.businessModule &&
            source.application === target.application &&
            (source.application === 'api' || source.application === 'web')
          ) {
            const graph = edges[source.application];
            if (
              !Object.hasOwn(graph, source.businessModule) ||
              !graph[source.businessModule]?.includes(target.businessModule)
            ) {
              report(
                node,
                'moduleEdge',
                `${source.application}: ${source.businessModule} -> ${target.businessModule}`,
              );
            }
          }
        }
      }

      function visit(node: Node) {
        if (isImportDeclaration(node) || isExportDeclaration(node)) {
          if (
            isExportDeclaration(node) &&
            source.publicEntry &&
            (!node.exportClause || isNamespaceExport(node.exportClause))
          ) {
            actions.push({ kind: 'explicitExports', node });
          }
          actions.push({ kind: 'check', node, specifierNode: node.moduleSpecifier });
        } else if (isExternalModuleReference(node)) {
          actions.push({
            kind: 'check',
            node,
            specifierNode: node.expression,
            resolutionMode: ModuleKind.CommonJS,
          });
        } else if (isImportTypeNode(node)) {
          actions.push({ kind: 'check', node, specifierNode: node.argument });
        } else if (isCallExpression(node)) {
          if (node.expression.kind === SyntaxKind.ImportKeyword) {
            actions.push({ kind: 'check', node, specifierNode: node.arguments[0] });
          } else if (
            isIdentifier(node.expression) &&
            node.expression.text === 'require' &&
            node.arguments[0]
          ) {
            actions.push({
              kind: 'check',
              node,
              specifierNode: node.arguments[0],
              resolutionMode: ModuleKind.CommonJS,
            });
          }
        }
        node.forEachChild(visit);
      }

      visit(sourceFile);
      for (const action of actions) {
        if (action.kind === 'explicitExports') {
          report(action.node, 'explicitExports');
        } else {
          await check(action.node, action.specifierNode, action.resolutionMode);
        }
      }
      return violations;
    } finally {
      await retained.dispose();
    }
  }

  async function lintFiles(files: readonly string[] = walk(root)): Promise<BoundaryViolation[]> {
    const violations: BoundaryViolation[] = [];
    for (const file of files) {
      if (!sourceExtensions.has(extname(file))) continue;
      let code: string | undefined;
      try {
        code = readFileSync(file, 'utf8');
        if (code.charCodeAt(0) === 0xfeff) code = code.slice(1);
      } catch {
        code = undefined;
      }
      if (code === undefined) continue;
      violations.push(...(await lintText(file, code)));
    }
    return violations;
  }

  let disposed: Promise<void> | undefined;
  function dispose(): Promise<void> {
    disposed ??= (async () => {
      await resolver.dispose();
      await api.close();
    })();
    return disposed;
  }

  return { dispose, lintFiles, lintText };
}

if (import.meta.main) {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const configurationErrors = validateModuleEdges(root, moduleEdges);
  if (configurationErrors.length > 0) {
    for (const error of configurationErrors) {
      console.error(`scripts/module-boundaries.config.ts: ${error}`);
    }
    process.exit(1);
  }
  const checker = createModuleBoundaryChecker(root, moduleEdges);
  let violations: BoundaryViolation[];
  try {
    violations = await checker.lintFiles();
  } finally {
    await checker.dispose();
  }
  for (const violation of violations) {
    const file = relative(root, violation.file).split(sep).join('/');
    console.error(`${file}:${violation.line}:${violation.column} ${violation.message}`);
  }
  if (violations.length > 0) {
    console.error(`\n${violations.length} module boundary violation(s).`);
    process.exit(1);
  }
}
