import { definePlugin, defineRule } from "vite-plus/lint/plugins";

const noNoopBlockRule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        "Disallow empty control-flow blocks (including comment-only blocks) that act as silent no-ops.",
    },
    messages: {
      noopBlock:
        "Empty control-flow block has no executable statements. Remove the dead branch/handler or implement its behavior.",
    },
  },
  createOnce(context) {
    return {
      BlockStatement(node) {
        if (node.body.length > 0) return;
        const parent = node.parent;
        if (!parent) return;
        if (
          parent.type === "IfStatement" ||
          parent.type === "WhileStatement" ||
          parent.type === "DoWhileStatement" ||
          parent.type === "ForStatement" ||
          parent.type === "ForInStatement" ||
          parent.type === "ForOfStatement"
        ) {
          context.report({
            node,
            messageId: "noopBlock",
          });
        }
      },
    };
  },
});

export default definePlugin({
  meta: {
    name: "honey-do-noop",
  },
  rules: {
    "no-noop-block": noNoopBlockRule,
  },
});
