import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button, Input, Divider } from '../components/common';
import toast from 'react-hot-toast';

const AuthShell = ({ children, title, subtitle }) => (
  <div style={{
    minHeight: '100vh',
    background: 'var(--bg-base)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    position: 'relative',
    overflow: 'hidden',
  }}>
    {/* Glow orb */}
    <div style={{
      position: 'absolute', width: 500, height: 500,
      borderRadius: '50%', top: -200, left: -100,
      background: 'radial-gradient(circle, rgba(0,225,200,0.06) 0%, transparent 70%)',
      pointerEvents: 'none',
    }} />
    <div style={{
      position: 'absolute', width: 400, height: 400,
      borderRadius: '50%', bottom: -150, right: -100,
      background: 'radial-gradient(circle, rgba(245,166,35,0.04) 0%, transparent 70%)',
      pointerEvents: 'none',
    }} />

    <div style={{
      width: '100%', maxWidth: 420,
      background: 'var(--bg-surface)',
      border: '1px solid var(--border-light)',
      borderRadius: 'var(--radius-xl)',
      padding: '40px 36px',
      animation: 'fadeIn 0.3s ease',
      position: 'relative',
    }}>
      {/* Logo */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 32 }}>
        <div style={{
          width: 36, height: 36, borderRadius: 10,
          background: 'var(--cyan)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: '0.9rem', fontWeight: 700, color: '#0a0a0f', fontFamily: 'var(--font-mono)',
          boxShadow: 'var(--cyan-glow)',
        }}>ET</div>
        <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, fontSize: '0.9rem', color: 'var(--text-primary)', letterSpacing: '0.05em' }}>EmailTracker</span>
      </div>

      <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.7rem', marginBottom: 6 }}>{title}</h2>
      <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: 28 }}>{subtitle}</p>
      {children}
    </div>
  </div>
);

export const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});
    const errs = {};
    if (!form.email) errs.email = 'Required';
    if (!form.password) errs.password = 'Required';
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setLoading(true);
    try {
      await login(form.email, form.password);
      toast.success('Welcome back!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your tracking dashboard">
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <Input label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} placeholder="you@example.com" autoFocus />
        <Input label="Password" type="password" value={form.password} onChange={set('password')} error={errors.password} placeholder="••••••••" />
        <Button type="submit" loading={loading} size="lg" style={{ marginTop: 8, fontFamily: 'var(--font-mono)', letterSpacing: '0.05em' }}>
          Sign In
        </Button>
        <Divider label="or" />
        <p style={{ textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
          No account?{' '}
          <Link to="/register" style={{ color: 'var(--cyan)', fontWeight: 600 }}>Create one →</Link>
        </p>
      </form>
    </AuthShell>
  );
};

export const RegisterPage = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});
    const errs = {};
    if (!form.name || form.name.length < 2) errs.name = 'At least 2 characters';
    if (!form.email) errs.email = 'Required';
    if (!form.password || form.password.length < 8) errs.password = 'Min 8 characters';
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setLoading(true);
    try {
      await register(form.name, form.email, form.password);
      toast.success('Account created!');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell title="Create account" subtitle="Start tracking your emails for free">
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
        <Input label="Full Name" value={form.name} onChange={set('name')} error={errors.name} placeholder="Alice Smith" autoFocus />
        <Input label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} placeholder="you@example.com" />
        <Input label="Password" type="password" value={form.password} onChange={set('password')} error={errors.password} placeholder="Min 8 characters" />
        <Button type="submit" loading={loading} size="lg" style={{ marginTop: 8, fontFamily: 'var(--font-mono)', letterSpacing: '0.05em' }}>
          Create Account
        </Button>
        <Divider label="or" />
        <p style={{ textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
          Already registered?{' '}
          <Link to="/login" style={{ color: 'var(--cyan)', fontWeight: 600 }}>Sign in →</Link>
        </p>
      </form>
    </AuthShell>
  );
};
