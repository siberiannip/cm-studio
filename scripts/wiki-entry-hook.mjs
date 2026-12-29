import process from "node:process";

function drainStdin() {
  return new Promise((resolve) => {
    process.stdin.resume();
    process.stdin.on("end", resolve);
    process.stdin.on("error", resolve);
  });
}

await drainStdin();

const message =
  "Mandatory CM Studio workflow (GEMINI.md): Read WIKI.md in the repository root before starting work in this session to load the single-file project memory (architecture, 8-model catalog, hard rules, pitfalls, and active branch status).";

process.stdout.write(
  JSON.stringify({
    injectSteps: [
      {
        systemMessage: {
          systemMessage: message,
        },
      },
    ],
  })
);
process.exit(0);
