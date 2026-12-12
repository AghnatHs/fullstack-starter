export const moduleApplications = ['api', 'web'] as const;

export type ModuleEdges = Record<
  (typeof moduleApplications)[number],
  Readonly<Record<string, readonly string[]>>
>;

export const moduleEdges: ModuleEdges = {
  api: {
    auth: [],
    health: [],
  },
  web: {
    auth: [],
    status: [],
  },
};
