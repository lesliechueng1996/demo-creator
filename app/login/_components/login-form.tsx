'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { LOGIN_SUCCESS_KEY } from '@/app/_components/flash-toast';
import { GlassActionButton } from '@/components/liquid-glass/glass-action-button';
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { authClient } from '@/lib/auth/auth-client';

const SWEEP_COLORS = ['#171717', '#404040', '#a3a3a3', '#f5f5f5'];

function getEmailError(input: HTMLInputElement) {
  if (input.validity.valueMissing) {
    return '请输入邮箱。';
  }
  if (input.validity.typeMismatch) {
    return '请输入有效的邮箱。';
  }
  return undefined;
}

function getPasswordError(input: HTMLInputElement) {
  if (input.validity.valueMissing) {
    return '请输入密码。';
  }
  return undefined;
}

export function LoginForm() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string>();
  const [passwordError, setPasswordError] = useState<string>();

  async function login() {
    const form = formRef.current;
    if (!form) {
      throw new Error('登录表单不可用');
    }

    const emailInput = form.elements.namedItem('email');
    const passwordInput = form.elements.namedItem('password');
    if (
      !(emailInput instanceof HTMLInputElement) ||
      !(passwordInput instanceof HTMLInputElement)
    ) {
      throw new Error('登录表单不可用');
    }

    const nextEmailError = getEmailError(emailInput);
    const nextPasswordError = getPasswordError(passwordInput);
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);

    if (nextEmailError || nextPasswordError) {
      throw new Error('请检查输入');
    }

    setFormError(null);

    const data = new FormData(form);
    const email = String(data.get('email') ?? '');
    const password = String(data.get('password') ?? '');
    const { error } = await authClient.signIn.email({ email, password });

    if (error) {
      setFormError('账号或密码不正确');
      throw new Error(error.message ?? '账号或密码不正确');
    }
  }

  return (
    <form
      ref={formRef}
      className="flex flex-col gap-6"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        event.currentTarget.querySelector('button')?.click();
      }}
    >
      <FieldGroup>
        <Field data-invalid={emailError ? true : undefined}>
          <FieldLabel htmlFor="email">邮箱</FieldLabel>
          <Input
            id="email"
            type="email"
            name="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={emailError ? true : undefined}
            onChange={() => {
              setFormError(null);
              setEmailError(undefined);
            }}
          />
          {emailError ? <FieldError>{emailError}</FieldError> : null}
        </Field>

        <Field data-invalid={passwordError ? true : undefined}>
          <FieldLabel htmlFor="password">密码</FieldLabel>
          <Input
            id="password"
            type="password"
            name="password"
            required
            autoComplete="current-password"
            placeholder="请输入密码"
            aria-invalid={passwordError ? true : undefined}
            onChange={() => {
              setFormError(null);
              setPasswordError(undefined);
            }}
          />
          {passwordError ? <FieldError>{passwordError}</FieldError> : null}
        </Field>
      </FieldGroup>

      {formError ? (
        <p className="text-sm text-destructive" role="alert">
          {formError}
        </p>
      ) : null}

      <GlassActionButton
        size="sm"
        material="tinted"
        className="w-full bg-primary text-primary-foreground"
        pendingLabel="登录中"
        successLabel="已登录"
        errorLabel="登录失败，重试"
        onAction={login}
        sweep={{
          change: () => {
            sessionStorage.setItem(LOGIN_SUCCESS_KEY, '1');
            router.replace('/');
          },
          colors: SWEEP_COLORS,
        }}
      >
        登录
      </GlassActionButton>
    </form>
  );
}
