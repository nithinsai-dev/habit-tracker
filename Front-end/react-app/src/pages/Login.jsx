import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios.js';
import AuthLayout from '../components/AuthLayout.jsx';
import Button from '../components/ui/Button.jsx';
import useToast from '../hooks/useToast.js';

function Login({ setToken }) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const toast = useToast();

    const handleLogin = async (e) => {
        e.preventDefault();
        setError('');

        if (!email.trim() || !password) {
            setError('Enter both your email and password.');
            return;
        }

        setLoading(true);
        try {
            const res = await api.post('/api/auth/login', {
                email: email.trim(),
                password,
            });

            localStorage.setItem('token', res.data.token);
            if (res.data.email) {
                localStorage.setItem('userEmail', res.data.email);
            }
            setToken(res.data.token);
            toast.success('Signed in');
            navigate('/');
        } catch (err) {
            const msg = err.response?.data?.message || 'Sign in failed. Check your credentials.';
            setError(msg);
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout
            title="Sign in"
            subtitle="Continue tracking your daily habits."
            error={error}
            footer={
                <p className="auth-footer-copy">
                    No account?{' '}
                    <Link to="/register" className="auth-text-link">
                        Create one
                    </Link>
                </p>
            }
        >
            <form onSubmit={handleLogin} className="auth-form-fields">
                <div className="form-group">
                    <label htmlFor="login-email">Email</label>
                    <input
                        id="login-email"
                        value={email}
                        type="email"
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@example.com"
                        autoComplete="email"
                        required
                        autoFocus
                    />
                </div>

                <div className="form-group">
                    <label htmlFor="login-password">Password</label>
                    <input
                        id="login-password"
                        value={password}
                        type="password"
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Enter password"
                        autoComplete="current-password"
                        required
                    />
                </div>

                <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    className="auth-submit-btn"
                    disabled={loading}
                >
                    {loading ? 'Signing in…' : 'Sign in'}
                </Button>
            </form>
        </AuthLayout>
    );
}

export default Login;
