import { screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import AuthScreen from './AuthScreen';
import { renderWithApp } from '../../test/renderWithApp';

describe('AuthScreen', () => {
  it('signs in with email and password', async () => {
    const { user, ctx } = renderWithApp(<AuthScreen />);

    await user.type(screen.getByLabelText('Email'), 'satyam@example.com');
    await user.type(screen.getByLabelText('Password'), 'secret123');
    await user.click(screen.getByRole('button', { name: /Sign in/ }));

    expect(ctx.loginUser).toHaveBeenCalledWith('satyam@example.com', 'secret123');
  });

  it('shows the server error when sign in fails', async () => {
    const { user } = renderWithApp(<AuthScreen />, {
      loginUser: vi.fn().mockRejectedValue(new Error('Invalid email or password.')),
    });

    await user.type(screen.getByLabelText('Email'), 'satyam@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong-pass');
    await user.click(screen.getByRole('button', { name: /Sign in/ }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password.');
    expect(screen.getByRole('button', { name: /Sign in/ })).toBeEnabled();
  });

  it('disables the button while signing in', async () => {
    let finish;
    const { user } = renderWithApp(<AuthScreen />, {
      loginUser: vi.fn(() => new Promise((resolve) => (finish = resolve))),
    });

    await user.type(screen.getByLabelText('Email'), 'satyam@example.com');
    await user.type(screen.getByLabelText('Password'), 'secret123');
    await user.click(screen.getByRole('button', { name: /Sign in/ }));

    expect(screen.getByRole('button', { name: /Please wait/ })).toBeDisabled();
    finish();
    expect(await screen.findByRole('button', { name: /Sign in/ })).toBeEnabled();
  });

  it('switches to registration and creates an account', async () => {
    const { user, ctx } = renderWithApp(<AuthScreen />);

    await user.click(screen.getByRole('button', { name: 'Create an account' }));
    expect(screen.getByRole('heading', { name: 'Create your account' })).toBeInTheDocument();
    expect(screen.getByText('At least 8 characters.')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Full name'), 'Satyam Kumar');
    await user.type(screen.getByLabelText('Email'), 'satyam@example.com');
    await user.type(screen.getByLabelText('Password'), 'secret123');
    await user.click(screen.getByRole('button', { name: /Create account/ }));

    expect(ctx.registerUser).toHaveBeenCalledWith('Satyam Kumar', 'satyam@example.com', 'secret123');
    expect(ctx.loginUser).not.toHaveBeenCalled();
  });

  it('asks for at least 8 characters when registering', async () => {
    const { user } = renderWithApp(<AuthScreen />);

    await user.click(screen.getByRole('button', { name: 'Create an account' }));

    expect(screen.getByLabelText('Password')).toHaveAttribute('minLength', '8');
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'new-password');
  });

  it('clears the error when switching modes', async () => {
    const { user } = renderWithApp(<AuthScreen />, {
      loginUser: vi.fn().mockRejectedValue(new Error('Invalid email or password.')),
    });

    await user.type(screen.getByLabelText('Email'), 'a@b.com');
    await user.type(screen.getByLabelText('Password'), 'x');
    await user.click(screen.getByRole('button', { name: /Sign in/ }));
    await screen.findByRole('alert');
    await user.click(screen.getByRole('button', { name: 'Create an account' }));

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows and hides the password', async () => {
    const { user } = renderWithApp(<AuthScreen />);
    const password = screen.getByLabelText('Password');

    expect(password).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    await user.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });
});
