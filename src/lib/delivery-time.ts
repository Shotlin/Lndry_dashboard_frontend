/** Hours as people say them: 48 to 72 is "2–3 days", 24 alone is "24 h". */
export const deliveryTime = (max: number | null, min: number | null) => {
  if (!max) return "—"
  const days = max >= 48 && max % 24 === 0 && (!min || min % 24 === 0)
  const unit = days ? 24 : 1
  return `${min && min < max ? `${min / unit}–` : ""}${max / unit} ${days ? "days" : "h"}`
}
