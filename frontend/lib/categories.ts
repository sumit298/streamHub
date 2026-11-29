// Colors of the category chip on stream and recording cards.
// One place, so Browse, Dashboard and Recordings always match.
const CATEGORY_STYLES: Record<string, string> = {
  gaming: "bg-purple-500/15 text-purple-300",
  music: "bg-pink-500/15 text-pink-300",
  art: "bg-blue-500/15 text-blue-300",
  technology: "bg-cyan-500/15 text-cyan-300",
  education: "bg-green-500/15 text-green-300",
  entertainment: "bg-yellow-500/15 text-yellow-300",
  sports: "bg-orange-500/15 text-orange-300",
  general: "bg-gray-500/15 text-gray-300",
};

export function getCategoryStyle(category: string | undefined): string {
  return CATEGORY_STYLES[category?.toLowerCase() ?? ""] || CATEGORY_STYLES.general;
}
