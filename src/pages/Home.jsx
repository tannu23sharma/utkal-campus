import { useNavigate } from 'react-router-dom';

export default function Home() {
    const navigate = useNavigate();
    const user = JSON.parse(localStorage.getItem('user') || 'null');

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login');
    };

    return (
        <div className="min-h-screen bg-slate-50">
            <nav className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
                <span className="text-lg font-bold text-indigo-600">Utkal Campus</span>
                <div className="flex items-center gap-4">
                    <span className="text-sm text-slate-700">Hi, {user?.fullName || 'Student'}</span>
                    <button
                        onClick={handleLogout}
                        className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg hover:bg-slate-100"
                    >
                        Logout
                    </button>
                </div>
            </nav>

            <main className="max-w-5xl mx-auto px-6 py-10">
                <h2 className="text-2xl font-bold text-slate-900">Vani Vihar Student Workspace</h2>
                <p className="text-slate-600 mt-1">Select a module to start exploring campus tools.</p>

                <div className="grid md:grid-cols-3 gap-6 mt-8">
                    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                        <h3 className="font-semibold text-slate-900">PYQs & Notes Vault</h3>
                        <p className="text-sm text-slate-500 mt-2">Browse verified previous year papers and semester notes.</p>
                    </div>
                    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                        <h3 className="font-semibold text-slate-900">CBCS SGPA Calculator</h3>
                        <p className="text-sm text-slate-500 mt-2">Calculate your Utkal CBCS semester and cumulative GPA.</p>
                    </div>
                    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                        <h3 className="font-semibold text-slate-900">Campus Feed & PG Board</h3>
                        <p className="text-sm text-slate-500 mt-2">Department updates, events, and Vani Vihar PG listings.</p>
                    </div>
                </div>
            </main>
        </div>
    );
}
