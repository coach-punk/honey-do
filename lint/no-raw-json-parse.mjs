import { definePlugin, defineRule } from "vite-plus/lint/plugins";

function isAllowedParserFile(filename) {
  const normalized = filename.replace(/\\/g, "/");
  return (
    normalized === "src/utils/parseLists.ts" || normalized.endsWith("/src/utils/parseLists.ts")
  );
}

function isJsonObject(node) {
  if (!node) return false;
  if (node.type === "Identifier" && node.name === "JSON") return true;
  if (
    node.type === "MemberExpression" &&
    !node.computed &&
    node.object.type === "Identifier" &&
    (node.object.name === "globalThis" || node.object.name === "window") &&
    node.property.type === "Identifier" &&
    node.property.name === "JSON"
  ) {
    return true;
  }
  return false;
}

function isParseProperty(node) {
  if (!node || node.type !== "MemberExpression") return false;
  if (!node.computed && node.property.type === "Identifier") {
    return node.property.name === "parse";
  }
  if (
    node.computed &&
    node.property.type === "Literal" &&
    typeof node.property.value === "string"
  ) {
    return node.property.value === "parse";
  }
  return false;
}

const noRawJsonParseRule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow raw JSON.parse outside src/utils/parseLists.ts so untrusted JSON is always shape-validated.",
    },
    messages: {
      noRawJsonParse:
        "Do not call JSON.parse directly; use parseHoneyDoLists() from src/utils/parseLists.ts (or structuredClone() for deep cloning).",
    },
  },
  createOnce(context) {
    return {
      CallExpression(node) {
        if (isAllowedParserFile(context.filename)) return;
        const callee = node.callee;
        if (
          callee.type === "MemberExpression" &&
          isJsonObject(callee.object) &&
          isParseProperty(callee)
        ) {
          context.report({
            node,
            messageId: "noRawJsonParse",
          });
        }
      },
    };
  },
});

export default definePlugin({
  meta: {
    name: "honey-do",
  },
  rules: {
    "no-raw-json-parse": noRawJsonParseRule,
  },
});
