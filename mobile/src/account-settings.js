import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, Linking } from 'react-native';
import { api } from './session';
import { useApp } from './context';
import { Button, Field, ErrorNote, styles as s } from './ui';
export default function AccountSettings() {
  const { user, refreshAccount, clearLocalSession, logout, notify, setTab } = useApp();
  const [name, setName] = useState(user.name),
    [password, setPassword] = useState(''),
    [confirm, setConfirm] = useState(false),
    [invite, setInvite] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  async function act(operation, success) {
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await operation();
      setMessage(typeof result === 'string' ? result : success);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function website(path) {
    const origin = process.env.EXPO_PUBLIC_WEB_URL;
    if (!origin) {
      notify('The website address has not been configured for this app build.');
      return;
    }
    try {
      await Linking.openURL(`${origin.replace(/\/$/, '')}${path}`);
    } catch {
      notify('Could not open the website.');
    }
  }
  return (
    <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      <Text style={s.eyebrow}>YOUR SPACE. YOUR SAY.</Text>
      <Text style={s.h1}>Hello, {user.name}.</Text>
      <Text style={s.body}>{user.email}</Text>
      <View style={s.section}>
        <Text style={s.h3}>Your details</Text>
        <Text style={s.small}>{user.role === 'owner' ? 'Property host' : 'Finding a stay'}</Text>
        <Field label="Your name" value={name} onChangeText={setName} maxLength={80} />
        <Button
          disabled={busy}
          onPress={() =>
            act(async () => {
              await api.updateAccount(name);
              await refreshAccount();
            }, 'Name updated.')
          }
        >
          Save name
        </Button>
      </View>
      <View style={s.section}>
        <Text style={s.h3}>{user.emailVerified ? 'Email confirmed.' : 'Confirm your inbox.'}</Text>
        <Text style={[s.small, { marginBottom: 20 }]}>
          Email verification confirms inbox access. It does not verify a person’s identity or
          property.
        </Text>
        {!user.emailVerified && (
          <Button
            disabled={busy}
            onPress={() =>
              act(
                () => api.requestVerification(),
                'Verification email requested. Open its link in your browser, then refresh here.',
              )
            }
          >
            Request verification email
          </Button>
        )}
        <Button
          outline
          disabled={busy}
          style={{ marginTop: 12 }}
          onPress={() =>
            act(async () => {
              const account = await refreshAccount();
              return account.emailVerified
                ? 'Your email is verified.'
                : 'Still awaiting confirmation. Open the link in your email.';
            })
          }
        >
          Refresh email status
        </Button>
      </View>
      {user.role !== 'owner' && (
        <View style={s.section}>
          <Text style={s.h3}>Have a host invitation?</Text>
          <Field
            label="64-character invitation code"
            value={invite}
            onChangeText={setInvite}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={64}
          />
          <Button
            disabled={busy}
            onPress={() =>
              act(async () => {
                await api.acceptOwnerInvitation(invite);
                await refreshAccount();
                setInvite('');
              }, 'Host invitation accepted.')
            }
          >
            Accept invitation
          </Button>
        </View>
      )}
      <View style={s.section}>
        <Text style={s.h3}>Your account controls</Text>
        <Text style={[s.small, { marginBottom: 20 }]}>
          You can request a password reset email. Open its secure link in your browser; changing the
          password signs out all existing sessions.
        </Text>
        <Button
          outline
          disabled={busy}
          onPress={() =>
            act(
              () => api.requestPasswordReset(user.email),
              'If an account matches, a reset email has been requested.',
            )
          }
        >
          Request password reset
        </Button>
        <Button outline style={{ marginTop: 12 }} onPress={() => setTab('Inbox')}>
          Your enquiries
        </Button>
        {user.isAdmin && (
          <Button outline style={{ marginTop: 12 }} onPress={() => website('/admin')}>
            Open staff console on website
          </Button>
        )}
        <Button outline style={{ marginTop: 12 }} onPress={() => website('/privacy')}>
          How we use your data
        </Button>
      </View>
      <View style={s.section}>
        <Text style={s.h3}>Close your account</Text>
        <Text style={[s.small, { marginBottom: 20 }]}>
          Closure signs out all sessions, removes saved stays and hides your listings immediately.
          Background cleanup removes your listing content and messages. Backup copies follow the
          operator’s retention schedule.
        </Text>
        <Field
          label="Current password to close account"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete="current-password"
          maxLength={128}
        />
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: confirm }}
          onPress={() => setConfirm(!confirm)}
          style={{ paddingVertical: 16 }}
        >
          <Text style={s.body}>{confirm ? '☑' : '☐'} I understand this closes my account.</Text>
        </Pressable>
        <Button
          disabled={busy || !confirm || !password}
          style={{ backgroundColor: '#A23425' }}
          onPress={() =>
            act(async () => {
              await api.closeAccount(password);
              await clearLocalSession();
              notify('Your account is closed. Remaining content cleanup is queued.');
            }, 'Account closed.')
          }
        >
          Close my account
        </Button>
      </View>
      {message ? (
        <Text accessibilityRole="alert" style={[s.body, { marginBottom: 20 }]}>
          {message}
        </Text>
      ) : null}
      <ErrorNote message={error} />
      <Button outline disabled={busy} onPress={logout}>
        Sign out
      </Button>
    </ScrollView>
  );
}
