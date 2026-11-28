export default {
  async redirects() {
    return ["/trends", "/reports"].map((source) => ({
      source,
      destination: "/overview",
      permanent: true,
    }));
  },
  async rewrites() {
    return [
      {
        source: "/api/v1/:path*",
        destination:
          (process.env.API_ORIGIN || "http://127.0.0.1:4100") +
          "/api/v1/:path*",
      },
    ];
  },
};
