import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      // Halaman lama digabung ke /tanya. Query string (?q=) ikut diteruskan otomatis.
      { source: "/search", destination: "/tanya", permanent: true },
      { source: "/riset", destination: "/tanya", permanent: true },
    ];
  },
};

export default nextConfig;
