/// <reference types="next" />
/// <reference types="next/image-types/global" />

// NOTE: This file should not be edited.
// it is automatically updated by Next.js to ensure proper type-checking.

declare module '*.css' {
  const content: Record<string, string>;
  export default content;
}

declare global {
  interface Window {
    hcaptcha?: {
      render: (element: string | HTMLElement, config: any) => void;
      execute: () => void;
    };
    onHcaptchaLoad?: () => void;
  }
}
