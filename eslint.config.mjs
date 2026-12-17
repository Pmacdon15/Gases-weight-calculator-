import next from "eslint-config-next";

const config = [...next, { ignores: [".next/**", "node_modules/**", "widget/**", "next-env.d.ts"] }];

export default config;
