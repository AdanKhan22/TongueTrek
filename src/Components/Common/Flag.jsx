export default function Flag({ id, size = 32 }) {
  return <img className="flag" src={`${import.meta.env.BASE_URL}flags/${id.toLowerCase()}.svg`} width={size} height={size * 0.75} alt="" loading="lazy" />;
}
