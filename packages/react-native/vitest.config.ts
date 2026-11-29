import { fileURLToPath } from "node:url"
import { defineConfig } from "vitest/config"

export default defineConfig({
  resolve: {
    alias: {
      "react-native": fileURLToPath(
        new URL("./test/react-native-stub.tsx", import.meta.url)
      ),
    },
  },
  test: { environment: "node", include: ["test/*.test.{ts,tsx}"] },
})
