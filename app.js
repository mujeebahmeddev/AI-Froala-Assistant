// app.js — stable Froala + floating AI button integration

document.addEventListener("DOMContentLoaded", function () {
  // Init Froala with full toolbar
  const editor = new FroalaEditor("#editor", {
    toolbarButtons: [
      "bold",
      "italic",
      "underline",
      "strikeThrough",
      "|",
      "paragraphFormat",
      "align",
      "formatOL",
      "formatUL",
      "|",
      "insertLink",
      "insertImage",
      "insertVideo",
      "insertTable",
      "insertHR",
      "|",
      "color",
      "fontFamily",
      "fontSize",
      "|",
      "undo",
      "redo",
      "html",
      "|",
      "ai",
    ],
    height: 420,
    quickInsertTags: [],
  });

  // Define AI icon + command in Froala toolbar
  FroalaEditor.DefineIcon("ai", { NAME: "magic", SVG_KEY: "star" });
  FroalaEditor.RegisterCommand("ai", {
    title: "Generate with AI",
    focus: true,
    undo: true,
    refreshAfterCallback: true,
    callback: function () {
      const editorInstance = this;
      const prompt = editorInstance.html.get().trim();
      if (!prompt) {
        alert("Type or select some text before generating with AI.");
        return;
      }
      callGenerateAPI(prompt, (generated) => {
        if (generated) editorInstance.html.insert(`<p>${generated}</p>`);
        else alert("No response from AI.");
      });
    },
  });

  // Floating button hooks into same API flow
  const floatingBtn = document.getElementById("floatingAI");
  if (floatingBtn) {
    floatingBtn.addEventListener("click", () => {
      // Ask user for a short prompt if editor empty
      const promptFromEditor = editor.html
        .get()
        .replace(/<[^>]+>/g, "")
        .trim();
      let prompt = promptFromEditor;
      if (!prompt) {
        prompt = prompt || promptFromEditor || promptFromUser();
        if (!prompt) return;
      }

      // Use the same API call; append result
      callGenerateAPI(prompt, (generated) => {
        if (generated) editor.html.insert(`<p>${generated}</p>`);
        else alert("No response from AI.");
      });
    });
  }

  // Prompt helper (browser-native prompt for quick demo)
  function promptFromUser() {
    const p = window.prompt(
      "Type a prompt for the AI (e.g. 'Write a short paragraph about teamwork'):"
    );
    return p ? p.trim() : "";
  }

  // Centralized API call helper
  function callGenerateAPI(prompt, cb) {
    fetch("/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    })
      .then((res) => {
        if (!res.ok)
          return res.text().then((t) => {
            throw new Error(`Server ${res.status}: ${t}`);
          });
        return res.json();
      })
      .then((data) => {
        cb(data && data.generatedText ? data.generatedText : null);
      })
      .catch((err) => {
        console.error("AI call error:", err);
        alert("Error calling AI. See console for details.");
        cb(null);
      });
  }
});
