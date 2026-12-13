import 'react';

declare global {
  interface Window {
    AFRAME: any;
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

declare module 'react' {
  namespace JSX {
    interface IntrinsicElements {
      'a-scene': any;
      'a-entity': any;
      'a-box': any;
      'a-sphere': any;
      'a-cylinder': any;
      'a-cone': any;
      'a-octahedron': any;
      'a-plane': any;
      'a-circle': any;
      'a-ring': any;
      'a-text': any;
      'a-sky': any;
      'a-light': any;
      'a-camera': any;
      'a-cursor': any;
      'a-assets': any;
      'a-asset-item': any;
      [elemName: `a-${string}`]: any;
    }
  }
}

export {};
