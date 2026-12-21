import { definePlugin, defineRule } from "vite-plus/lint/plugins";

function isAllowedHelperFile(filename) {
  const normalized = filename.replace(/\\/g, "/");
  return (
    normalized === "src/utils/taskStatus.ts" || normalized.endsWith("/src/utils/taskStatus.ts")
  );
}

function isSignifierExpr(node) {
  if (!node) return false;
  if (node.type === "Identifier" && node.name === "signifier") return true;
  if (
    node.type === "MemberExpression" &&
    !node.computed &&
    node.property.type === "Identifier" &&
    node.property.name === "signifier"
  ) {
    return true;
  }
  if (
    node.type === "MemberExpression" &&
    node.computed &&
    node.property.type === "Literal" &&
    node.property.value === "signifier"
  ) {
    return true;
  }
  return false;
}

function isCompletedLiteral(node) {
  return node?.type === "Literal" && node.value === "completed";
}

const noInlineCompletedCheckRule = defineRule({
  meta: {
    type: "problem",
    docs: {
      description:
        'Disallow inline comparisons of signifier with "completed" outside src/utils/taskStatus.ts.',
    },
    messages: {
      noInlineCompletedCheck:
        'Do not check signifier === "completed" inline; use isTaskDone(task) from src/utils/taskStatus.ts.',
    },
  },
  createOnce(context) {
    return {
      BinaryExpression(node) {
        if (isAllowedHelperFile(context.filename)) return;
        if (
          node.operator !== "===" &&
          node.operator !== "!==" &&
          node.operator !== "==" &&
          node.operator !== "!="
        ) {
          return;
        }
        const matches =
          (isSignifierExpr(node.left) && isCompletedLiteral(node.right)) ||
          (isSignifierExpr(node.right) && isCompletedLiteral(node.left));
        if (matches) {
          context.report({
            node,
            messageId: "noInlineCompletedCheck",
          });
        }
      },
    };
  },
});

export default definePlugin({
  meta: {
    name: "honey-do-completed",
  },
  rules: {
    "no-inline-completed-check": noInlineCompletedCheckRule,
  },
});
