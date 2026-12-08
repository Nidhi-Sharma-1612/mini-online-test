// Temporary pages, replaced feature by feature in the next steps.
function Placeholder({ title }: { title: string }) {
  return (
    <section className="card">
      <h1>{title}</h1>
      <p className="muted">Coming soon.</p>
    </section>
  );
}

export const AdminQuestionsPage = () => <Placeholder title="Manage questions" />;
