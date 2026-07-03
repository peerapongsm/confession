/** @type {import('next').NextConfig} */
const nextConfig = {
  output: "export",
  basePath: "/confession",
  trailingSlash: true,
  images: { unoptimized: true },
};
export default nextConfig;
