/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Prototype build: don't fail production build on lint warnings.
  eslint: { ignoreDuringBuilds: true },
  // Published under https://datadriven.skytel.tech/panel/ behind IIS reverse
  // proxy → PM2. Standalone output produces server.js for PM2.
  output: "standalone",
  basePath: "/panel",
  assetPrefix: "/panel",
  // BigQuery client lib is server-only; keep it out of the client bundle.
  serverExternalPackages: ["@google-cloud/bigquery"],
};

export default nextConfig;
