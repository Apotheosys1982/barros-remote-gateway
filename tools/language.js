self.addEventListener("message", ({ data }) => {
  if (data.action === "initialize" && data.payload?.langs?.[0]?.code === "eng")
    data.payload.langs = "eng";
});
