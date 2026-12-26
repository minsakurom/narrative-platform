// Expo projects normally generate expo-env.d.ts. The public environment variables
// consumed by this app are declared here so strict type checking does not depend on codegen.
declare namespace NodeJS {
  interface ProcessEnv {
    readonly EXPO_PUBLIC_API_BASE_URL?: string;
    readonly EXPO_PUBLIC_API_TIMEOUT_MS?: string;
  }
}
