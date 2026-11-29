import { defineConfig } from "vitest/config"

export default defineConfig({
  resolve: {
    external: [
      "react-native",
      "test-renderer",
      "@testing-library/react-native",
    ],
  },
  test: {
    environment: "node",
    include: ["test/*.test.{ts,tsx}"],
    setupFiles: ["./test/setup.mjs"],
  },
})
