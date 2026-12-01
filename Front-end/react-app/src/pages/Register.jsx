import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/axios.js';
import AuthLayout from '../components/AuthLayout.jsx';
import Button from '../components/ui/Button.jsx';
import useToast from '../hooks/useToast.js';

function Register({ setToken }) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const navigate = useNavigate();
    const toast = useToast();

    const handleRegister = async (e) => {
        e.preventDefault();
        setError('');

        if (!email.trim() || !password) {
            setError('Fill in all fields.');
            return;
        }

        if (password.length < 6) {
            setError('Password must be at least 6 characters.');
            return;
        }

        if (password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }

        setLoading(true);
        try {
            const res = await api.post('/api/auth/register', {
                email: email.trim(),
                password,
            });

            if (res.data.token) {
                localStorage.setItem('token', res.data.token);
                if (res.data.email) {
                    localStorage.setItem('userEmail', res.data.email);
                }
                if (setToken) setToken(res.data.token);
                toast.success('Account created');
                navigate('/');
            } else {
                toast.success('Account created. Sign in to continue.');
                navigate('/login');
            }
        } catch (err) {
            const msg = err.response?.data?.message || 'Registration failed. Try again.';
            setError(msg);
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthLayout
            title="Create account"
            subtitle="Start tracking daily consistency."
            error={error}
            footer={
                <p className="auth-footer-copy">
                    Already have an account?{' '}
                    <Link to="/login" className="auth-text-link">
                        Sign in
                    </Link>
                </p>
            }
        >
            <form onSubmit={handleRegister} className="auth-form-fields">
                <div className="form-group">
                    <label htmlFor="reg-email">Email</label>
                    <input
                        id="reg-email"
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
                    <label htmlFor="reg-password">Password (min 6 characters)</label>
                    <input
                        id="reg-password"
                        value={password}
                        type="password"
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create a password"
                        autoComplete="new-password"
                        required
                    />
                </div>

                <div className="form-group">
                    <label htmlFor="reg-confirm-password">Confirm password</label>
                    <input
                        id="reg-confirm-password"
                        value={confirmPassword}
                        type="password"
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repeat password"
                        autoComplete="new-password"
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
                    {loading ? 'Creating account…' : 'Create account'}
                </Button>
            </form>
        </AuthLayout>
    );
}

export default Register;
