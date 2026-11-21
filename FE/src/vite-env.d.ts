declare module '*.png';
declare module '*.jpg';
declare module '*.jpeg';
declare module '*.gif';
declare module '*.webp';
declare module '*.svg' {
  const src: string;
  export default src;
}
/** Build-time environment variables injected by Vite. */
interface ImportMetaEnv {
  readonly VITE_API_URL?: string;
  /** @deprecated Legacy alias of VITE_API_URL. */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
