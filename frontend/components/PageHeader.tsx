/** Page title with a one-line description underneath. */
export default function PageHeader({
  title,
  description,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
}) {
  return (
    <div>
      <h1 className="text-[22px] font-semibold leading-tight tracking-tight text-text">
        {title}
      </h1>
      {description && (
        <p className="mt-1 max-w-[70ch] text-[14px] text-muted">
          {description}
        </p>
      )}
    </div>
  );
}
