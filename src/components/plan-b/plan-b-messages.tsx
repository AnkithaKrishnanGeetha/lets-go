/** A short message in the pop-up (empty, few options, all found, errors). */
export function PlanBMessage({
  text,
  tone = "info",
}: {
  text: string;
  tone?: "info" | "error";
}) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`text-sm font-medium ${tone === "error" ? "text-red-700" : "text-neutral-800"}`}
    >
      {text}
    </p>
  );
}
