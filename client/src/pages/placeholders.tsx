// Temporary pages, replaced feature by feature in the next steps.
function Placeholder({ title }: { title: string }) {
  return (
    <section className="card">
      <h1>{title}</h1>
      <p className="muted">Coming soon.</p>
    </section>
  );
}

export const LoginPage = () => <Placeholder title="Log in" />;
export const SignupPage = () => <Placeholder title="Sign up" />;
export const DashboardPage = () => <Placeholder title="Dashboard" />;
export const TestPage = () => <Placeholder title="Test" />;
export const ResultPage = () => <Placeholder title="Result" />;
export const HistoryPage = () => <Placeholder title="History" />;
export const AdminQuestionsPage = () => <Placeholder title="Manage questions" />;
