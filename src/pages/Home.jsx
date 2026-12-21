import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import CampusFeed from '../components/CampusFeed';
import ResourcesVault from '../components/ResourcesVault';
import ThemeToggle from '../components/ThemeToggle';

export default function Home() {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('FEED');
    const user = JSON.parse(localStorage.getItem('user') || 'null');

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login');
    };

    return (
        <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
            <nav className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-6 py-4 flex items-center justify-between sticky top-0 z-10">
                <div className="flex items-center gap-6">
          <span className="text-lg font-bold text-indigo-600 dark:text-indigo-400">
            Utkal Campus
          </span>
                    <div className="flex gap-2">
                        <button
                            onClick={() => setActiveTab('FEED')}
                            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                                activeTab === 'FEED'
                                    ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                        >
                            Campus Feed
                        </button>
                        <button
                            onClick={() => setActiveTab('RESOURCES')}
                            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                                activeTab === 'RESOURCES'
                                    ? 'bg-indigo-50 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300'
                                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                            }`}
                        >
                            Resources
                        </button>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <ThemeToggle />
                    <span className="text-sm text-slate-700 dark:text-slate-300 hidden sm:inline">
            Hi, {user?.fullName || 'Student'}
          </span>
                    <button
                        onClick={handleLogout}
                        className="px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                        Logout
                    </button>
                </div>
            </nav>

            <main className="max-w-3xl mx-auto px-4 py-8">
                {activeTab === 'FEED' ? <CampusFeed /> : <ResourcesVault />}
            </main>
        </div>
    );
}