export interface LvnzyProject {
  _id: string;
  slug?: string;
  // SEO overrides written by the admin SEO view (published tasks) - the
  // public /brick360/[slug] page prefers these over its built defaults
  seo?: {
    title?: string;
    description?: string;
    faq?: { question: string; answer: string }[];
  };
  property: any;
  developer: any;
  investment: any;
  meta: any;
  neighborhood: any;
  connectivity: any;
  originalProjectId?: {
    info?: any | null;
    [key: string]: any;
  } | null;
  score: any;
  scoreExists?: boolean;
}
