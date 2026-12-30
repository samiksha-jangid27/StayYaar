import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  Pressable,
  ScrollView,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Linking,
} from 'react-native';
import { Heart, MapPin, Plus, Check } from './icons';
import {
  money,
  monthlyTotal,
  moveInTotal,
  STAY_TYPES,
  CITIES,
  AMENITIES,
  listingSchema,
  listingInput,
} from '@stayyaar/domain';
import { api } from './session';
import { useApp } from './context';
import AccountSettings from './account-settings';
import { Button, Field, Choices, ErrorNote, Empty, colors, styles as s } from './ui';

function Card({ listing }) {
  const { favorite, favorites, openStay, compare, comparison } = useApp(),
    saved = favorites.some((l) => l.id === listing.id),
    added = comparison.some((l) => l.id === listing.id);
  return (
    <View style={s.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View ${listing.title}`}
        onPress={() => openStay(listing)}
      >
        <Image
          source={{ uri: listing.photos[0] }}
          style={s.cardImage}
          accessibilityIgnoresInvertColors
        />
        <View style={s.typeTag}>
          <Text style={{ fontSize: 12, color: colors.ink }}>{listing.type}</Text>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${saved ? 'Unsave' : 'Save'} ${listing.title}`}
        accessibilityState={{ selected: saved }}
        style={s.heart}
        onPress={() => favorite(listing)}
      >
        <Heart
          size={20}
          color={saved ? colors.blue : colors.ink}
          fill={saved ? colors.blue : 'none'}
        />
      </Pressable>
      <View style={s.cardBody}>
        <View style={s.row}>
          <MapPin size={13} color={colors.muted} />
          <Text style={s.small}>
            {listing.locality}, {listing.city}
          </Text>
        </View>
        <Pressable accessibilityRole="button" onPress={() => openStay(listing)}>
          <Text style={[s.h3, { marginTop: 10 }]}>{listing.title}</Text>
        </Pressable>
        <Text style={s.small}>
          {listing.bedroomOccupants} per bedroom · {listing.householdSize} in the home
        </Text>
        <Text style={[s.small, { marginTop: 7 }]}>{listing.amenities.slice(0, 3).join(' · ')}</Text>
        <View style={s.divider} />
        <View style={s.between}>
          <View>
            <Text style={s.price}>
              {money(monthlyTotal(listing))}
              <Text style={s.small}> / month</Text>
            </Text>
            <Text style={s.small}>Known recurring cost</Text>
          </View>
          <Pressable
            onPress={() => compare(listing)}
            accessibilityRole="button"
            accessibilityLabel={`${added ? 'Remove' : 'Add'} ${listing.title} ${added ? 'from' : 'to'} comparison`}
            style={{ padding: 10 }}
          >
            {added ? (
              <Check color={colors.blue} size={22} />
            ) : (
              <Plus color={colors.ink} size={22} />
            )}
          </Pressable>
        </View>
        <Text style={s.caption}>
          {listing.isDemo ? 'Demo stay · illustrative photo' : 'Owner-listed · not verified'}
        </Text>
      </View>
    </View>
  );
}

export function Explore() {
  const [data, setData] = useState(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [q, setQ] = useState(''),
    [city, setCity] = useState(''),
    [type, setType] = useState(''),
    [maxRent, setMaxRent] = useState(''),
    [amenities, setAmenities] = useState([]),
    [moveIn, setMoveIn] = useState(''),
    [months, setMonths] = useState(''),
    [advanced, setAdvanced] = useState(false),
    [filters, setFilters] = useState({}),
    [page, setPage] = useState(1),
    [reload, setReload] = useState(0);
  const filterKey = JSON.stringify(filters);
  useEffect(() => {
    let active = true;
    api
      .listings({ ...JSON.parse(filterKey), page, limit: 12 })
      .then((r) => {
        if (active) {
          setData(r);
          setError('');
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [filterKey, page, reload]);
  function search() {
    setBusy(true);
    setPage(1);
    setFilters({
      q,
      city,
      type,
      maxRent,
      amenities: amenities.join(','),
      moveIn,
      months,
    });
    setReload((r) => r + 1);
  }
  const header = (
    <View>
      <Text style={s.eyebrow}>NEW CITY. YOUR KIND OF HOME.</Text>
      <Text style={s.h1}>
        Find your stay,
        <Text style={{ color: colors.blue, fontStyle: 'italic' }}> yaar!</Text>
      </Text>
      <Text style={s.body}>
        A room for your routine. A little more clarity. A lot more belonging.
      </Text>
      <View style={s.hero}>
        <Image source={require('../assets/open-door.webp')} style={s.heroImage} />
      </View>
      <Field
        label="Where to?"
        value={q}
        onChangeText={setQ}
        placeholder="City or neighbourhood"
        returnKeyType="search"
        onSubmitEditing={search}
      />
      <Choices values={['', ...STAY_TYPES]} value={type} onChange={setType} />
      <Pressable accessibilityRole="button" onPress={() => setAdvanced(!advanced)}>
        <Text style={s.link}>
          {advanced ? 'Fewer filters' : 'Budget, city & a few more things'}
        </Text>
      </Pressable>
      {advanced && (
        <View style={s.section}>
          <Field
            label="Known monthly budget (₹)"
            value={maxRent}
            onChangeText={setMaxRent}
            keyboardType="numeric"
            placeholder="No maximum"
          />
          <Choices label="City" values={['', ...CITIES]} value={city} onChange={setCity} />
          <Field
            label="Move-in date (YYYY-MM-DD)"
            value={moveIn}
            onChangeText={setMoveIn}
            placeholder="Flexible"
          />
          <Field
            label="Stay length (months)"
            value={months}
            onChangeText={setMonths}
            keyboardType="numeric"
            placeholder="Flexible"
          />
          <Choices
            label="Amenities"
            values={AMENITIES}
            value={amenities}
            onChange={setAmenities}
            multiple
          />
        </View>
      )}
      <Button onPress={search} disabled={busy}>
        {busy ? 'Finding your stay…' : 'Find my stay'}
      </Button>
      <Text style={[s.h2, { marginTop: 30 }]}>
        {data ? `${data.total} places. Fresh starts.` : 'Good places. Fresh starts.'}
      </Text>
      <Text style={[s.small, { marginBottom: 20 }]}>
        Utilities are additional unless explicitly included.
      </Text>
      <ErrorNote message={error} />
      {!data && !error && <ActivityIndicator color={colors.blue} />}
    </View>
  );
  return (
    <FlatList
      data={data?.listings || []}
      keyExtractor={(l) => l.id}
      renderItem={({ item }) => <Card listing={item} />}
      contentContainerStyle={s.content}
      ListHeaderComponent={header}
      refreshControl={
        <RefreshControl
          refreshing={busy}
          onRefresh={() => {
            setBusy(true);
            setReload((r) => r + 1);
          }}
          tintColor={colors.blue}
        />
      }
      ListEmptyComponent={
        data && !error ? (
          <Empty title="A little too specific?">
            Try a wider budget or a nearby neighbourhood.
          </Empty>
        ) : null
      }
      ListFooterComponent={
        data?.pages > 1 ? (
          <View style={s.between}>
            <Button
              outline
              disabled={page <= 1}
              onPress={() => {
                setBusy(true);
                setPage((p) => p - 1);
              }}
            >
              Previous
            </Button>
            <Text style={s.small}>
              {page} / {data.pages}
            </Text>
            <Button
              outline
              disabled={page >= data.pages}
              onPress={() => {
                setBusy(true);
                setPage((p) => p + 1);
              }}
            >
              Next
            </Button>
          </View>
        ) : null
      }
    />
  );
}

export function Saved() {
  const { user, favorites, setTab } = useApp();
  return (
    <FlatList
      data={user ? favorites : []}
      keyExtractor={(l) => l.id}
      renderItem={({ item }) => <Card listing={item} />}
      contentContainerStyle={s.content}
      ListHeaderComponent={
        <>
          <Text style={s.eyebrow}>KEEP THE POSSIBILITIES CLOSE</Text>
          <Text style={s.h1}>Your little shortlist.</Text>
        </>
      }
      ListEmptyComponent={
        <Empty title={user ? 'Room for possibility.' : 'A place for your favourites.'}>
          {user ? (
            <Text style={s.body}>Tap the heart on a stay to save it here.</Text>
          ) : (
            <>
              <Text style={s.body}>Sign in to keep your shortlist across web and mobile.</Text>
              <Button onPress={() => setTab('Account')} style={{ marginTop: 20 }}>
                Sign in
              </Button>
            </>
          )}
        </Empty>
      }
    />
  );
}

function CostRow({ label, value, total = false }) {
  return (
    <View
      style={[
        s.costRow,
        total && {
          borderTopWidth: 1,
          borderColor: colors.line,
          paddingTop: 15,
        },
      ]}
    >
      <Text style={[s.small, total && { fontWeight: '700', color: colors.ink }, { flex: 1 }]}>
        {label}
      </Text>
      <Text
        style={[
          s.small,
          {
            color: colors.ink,
            fontWeight: total ? '700' : '500',
            flex: 1,
            textAlign: 'right',
          },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}
export function Detail({ listing, close }) {
  const { user, favorite, favorites, setTab, notify, editListing, refresh } = useApp(),
    [message, setMessage] = useState(''),
    [moveIn, setMoveIn] = useState(
      listing.availableFrom > new Date().toISOString().slice(0, 10)
        ? listing.availableFrom
        : new Date().toISOString().slice(0, 10),
    ),
    [busy, setBusy] = useState(false),
    [sent, setSent] = useState(false),
    [error, setError] = useState(''),
    [photo, setPhoto] = useState(0);
  async function send() {
    setBusy(true);
    setError('');
    try {
      await api.inquire(listing.id, { message, moveIn });
      setSent(true);
      refresh();
      notify('Your enquiry is on its way.');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1 }}
    >
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.eyebrow}>{listing.type.toUpperCase()}</Text>
        <Text style={s.h1}>{listing.title}</Text>
        <Text style={s.small}>
          {listing.locality}, {listing.city} · Approximate area
        </Text>
        <Image
          source={{ uri: listing.photos[photo] }}
          style={[s.cardImage, { borderRadius: 20, marginTop: 20 }]}
        />
        <Text style={s.caption}>
          {listing.isDemo
            ? 'Illustrative demo property and photo'
            : 'Owner-provided photo · not verified'}
        </Text>
        {listing.photos.length > 1 && (
          <View style={[s.row, { marginTop: 10 }]}>
            {listing.photos.map((url, index) => (
              <Pressable
                key={url}
                onPress={() => setPhoto(index)}
                accessibilityLabel={`View photo ${index + 1}`}
              >
                <Image
                  source={{ uri: url }}
                  style={{
                    height: 55,
                    width: 65,
                    borderRadius: 8,
                    borderWidth: 2,
                    borderColor: photo === index ? colors.blue : 'transparent',
                  }}
                />
              </Pressable>
            ))}
          </View>
        )}
        <View style={s.section}>
          <Text style={s.h2}>Everyday life here.</Text>
          <Text style={s.body}>{listing.description}</Text>
          <View style={[s.chips, { marginTop: 15 }]}>
            {listing.amenities.map((a) => (
              <Text key={a} style={[s.chip, s.small]}>
                {a}
              </Text>
            ))}
          </View>
        </View>
        <View style={s.section}>
          <Text style={s.h2}>The people & the space</Text>
          <CostRow label="People in your bedroom" value={listing.bedroomOccupants} />
          <CostRow label="Total household" value={listing.householdSize} />
          <CostRow label="Bathrooms" value={listing.bathrooms} />
          <Text style={s.body}>
            {listing.householdNotes || 'Household details have not been provided.'}
          </Text>
          <Text style={[s.small, { marginTop: 15 }]}>
            {listing.householdSource}. Private identities and routines are not published.
          </Text>
        </View>
        <View style={s.section}>
          <Text style={s.h2}>A clear look at the costs</Text>
          <Text style={[s.price, { marginBottom: 22 }]}>
            {money(monthlyTotal(listing))}
            <Text style={s.small}> / month known cost</Text>
          </Text>
          <CostRow label="Base rent" value={money(listing.rent)} />
          <CostRow label="Maintenance" value={money(listing.maintenance)} />
          <CostRow label="Known recurring total" value={money(monthlyTotal(listing))} total />
          <View
            style={{
              backgroundColor: colors.honey,
              padding: 14,
              borderRadius: 10,
              marginBottom: 20,
            }}
          >
            <Text style={s.small}>
              Utilities: {listing.utilities}.{' '}
              {listing.utilities !== 'Included' ? 'Not included in the known total.' : ''}
            </Text>
          </View>
          <CostRow label="Refundable deposit*" value={money(listing.deposit)} />
          <CostRow label="One-time fees" value={money(listing.oneTimeFee)} />
          <CostRow label="Known move-in amount" value={money(moveInTotal(listing))} total />
          <Text style={s.small}>
            First month + deposit + one-time fees. *Confirm all deductions and refund terms in
            writing.
          </Text>
        </View>
        <View style={s.section}>
          <Text style={s.h2}>The practical details</Text>
          <CostRow label="Available from" value={listing.availableFrom} />
          <CostRow label="Minimum stay" value={`${listing.minStayMonths} months`} />
          <CostRow label="Notice period" value={`${listing.noticeDays} days`} />
          <Text style={s.body}>{listing.houseRules || 'Ask the owner about house rules.'}</Text>
        </View>
        <Button outline onPress={() => favorite(listing)}>
          {favorites.some((l) => l.id === listing.id)
            ? 'Remove from saved stays'
            : 'Save this stay'}
        </Button>
        <View style={s.section}>
          <Text style={s.h2}>Start a conversation.</Text>
          {sent ? (
            <>
              <Text style={s.body}>Enquiry sent. An enquiry is not a reservation or tenancy.</Text>
              <Button
                onPress={() => {
                  close();
                  setTab('Inbox');
                }}
                style={{ marginTop: 20 }}
              >
                View my enquiries
              </Button>
            </>
          ) : !user ? (
            <Button
              onPress={() => {
                close();
                setTab('Account');
              }}
            >
              Sign in to enquire
            </Button>
          ) : !user.emailVerified && user.requiresEmailVerification ? (
            <Button
              onPress={() => {
                close();
                setTab('Account');
              }}
            >
              Verify email in Account before enquiring
            </Button>
          ) : user.id === listing.ownerId ? (
            <Button
              onPress={() => {
                close();
                editListing(listing);
              }}
            >
              Edit your stay
            </Button>
          ) : (
            <>
              <Field
                label="Preferred move-in (YYYY-MM-DD)"
                value={moveIn}
                onChangeText={setMoveIn}
              />
              <Field
                label="A note for the owner"
                value={message}
                onChangeText={setMessage}
                multiline
                maxLength={2000}
                placeholder="Introduce yourself and ask about a visit…"
              />
              <Text style={[s.small, { marginBottom: 15 }]}>
                Sending shares your name, email and message with this owner. This is a conversation,
                not a booking.
              </Text>
              <ErrorNote message={error} />
              <Button disabled={busy} onPress={send}>
                {busy ? 'Sending…' : 'Send enquiry'}
              </Button>
            </>
          )}
          <NativeReport listing={listing} />
          <Text style={[s.small, { marginTop: 20 }]}>
            Owner and property verification are not yet available. Visit the property and check
            written terms before paying or sharing documents.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Account() {
  const { user, authenticate, notify } = useApp(),
    [mode, setMode] = useState('Sign in'),
    [name, setName] = useState(''),
    [email, setEmail] = useState(''),
    [password, setPassword] = useState(''),
    [role, setRole] = useState('seeker'),
    [invitationToken, setInvitationToken] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  async function submit() {
    setBusy(true);
    setError('');
    try {
      if (mode === 'Reset password') {
        await api.requestPasswordReset(email);
        notify(
          'If an account matches, a reset email has been requested. Open the link in your browser.',
        );
        return;
      }
      await authenticate(
        await (mode === 'Sign in'
          ? api.login({ email, password })
          : api.register({ name, email, password, role, invitationToken })),
      );
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  if (user) return <AccountSettings key={user.id} />;
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1 }}
    >
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={s.eyebrow}>THERE’S ROOM FOR YOU</Text>
        <Text style={s.h1}>Come on in.</Text>
        <Choices
          values={['Sign in', 'Create account', 'Reset password']}
          value={mode}
          onChange={setMode}
        />
        {mode === 'Create account' && (
          <Field label="Your name" value={name} onChangeText={setName} autoComplete="name" />
        )}
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />
        {mode !== 'Reset password' && (
          <>
            {' '}
            <Field
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoComplete={mode === 'Create account' ? 'new-password' : 'current-password'}
            />
          </>
        )}
        {mode === 'Create account' && (
          <>
            <Text style={[s.small, { marginBottom: 15 }]}>Use at least 12 characters.</Text>
            <Choices
              label="Account type"
              values={['seeker', 'owner']}
              value={role}
              onChange={setRole}
            />
          </>
        )}
        {mode === 'Create account' && role === 'owner' && (
          <Field
            label="Host invitation code (required for live pilot)"
            value={invitationToken}
            onChangeText={setInvitationToken}
            autoCapitalize="none"
            autoCorrect={false}
            maxLength={64}
          />
        )}
        <ErrorNote message={error} />
        <Button disabled={busy} onPress={submit}>
          {busy ? 'Opening the door…' : mode}
        </Button>
        <Text style={[s.small, { marginTop: 20 }]}>
          We store your account and saved stays. Your email is shared with an owner when you send an
          enquiry. Use Reset password to request a secure email link. After signing in, manage
          verification and account closure here.
        </Text>
        <View style={s.section}>
          <Text style={s.h3}>Just exploring?</Text>
          <Text style={s.small}>
            Demo accounts use shared sample data. Do not put personal information in demo enquiries.
          </Text>
          <View style={{ gap: 10, marginTop: 20 }}>
            {['guest', 'owner'].map((r) => (
              <Button
                outline
                key={r}
                onPress={() => {
                  setMode('Sign in');
                  setEmail(`${r}@stayyaar.demo`);
                  setPassword('StayYaarDemo!2026');
                }}
              >
                Fill {r} demo
              </Button>
            ))}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Inbox() {
  const { user, setTab, revision, notify } = useApp(),
    [data, setData] = useState(null),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(''),
    [reload, setReload] = useState(0);
  useEffect(() => {
    if (user)
      api
        .inquiries()
        .then((r) => setData(r.inquiries))
        .catch((e) => setError(e.message));
  }, [user, revision, reload]);
  async function update(id, status) {
    setBusy(id);
    try {
      await api.updateInquiry(id, status);
      setReload((r) => r + 1);
      notify('Enquiry updated.');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy('');
    }
  }
  return (
    <ScrollView contentContainerStyle={s.content}>
      <Text style={s.eyebrow}>CONVERSATIONS, NOT COMMITMENTS</Text>
      <Text style={s.h1}>Your enquiries.</Text>
      <Text style={s.body}>
        An accepted enquiry means the owner is open to talking. It does not reserve a stay.
      </Text>
      <ErrorNote message={error} />
      {!user ? (
        <Empty title="Let’s get you settled in.">
          <Button onPress={() => setTab('Account')}>Sign in</Button>
        </Empty>
      ) : !data ? (
        <ActivityIndicator color={colors.blue} style={{ margin: 30 }} />
      ) : !data.length ? (
        <Empty title="No conversations just yet.">Your enquiries will appear here.</Empty>
      ) : (
        data.map((i) => (
          <View key={i.id} style={s.section}>
            <View style={s.status}>
              <Text style={s.statusText}>{i.status}</Text>
            </View>
            <Text style={s.h3}>{i.title}</Text>
            <Text style={s.small}>
              {i.direction === 'received' ? `From ${i.senderName}` : 'Sent to owner'} · Move-in:{' '}
              {i.moveIn}
            </Text>
            <Text style={[s.body, { marginVertical: 20 }]}>{i.message}</Text>
            {i.senderEmail && (
              <Pressable onPress={() => Linking.openURL(`mailto:${i.senderEmail}`)}>
                <Text style={s.link}>Reply to {i.senderEmail}</Text>
              </Pressable>
            )}
            {i.status === 'pending' && (
              <View style={{ gap: 10, marginTop: 15 }}>
                {i.direction === 'received' ? (
                  <>
                    <Button disabled={busy === i.id} onPress={() => update(i.id, 'accepted')}>
                      Accept conversation
                    </Button>
                    <Button
                      outline
                      disabled={busy === i.id}
                      onPress={() => update(i.id, 'declined')}
                    >
                      Decline
                    </Button>
                  </>
                ) : (
                  <Button
                    outline
                    disabled={busy === i.id}
                    onPress={() => update(i.id, 'cancelled')}
                  >
                    Cancel enquiry
                  </Button>
                )}
              </View>
            )}
          </View>
        ))
      )}
    </ScrollView>
  );
}

export function Studio() {
  const { user, setTab, editListing, revision } = useApp(),
    [listings, setListings] = useState(null),
    [error, setError] = useState('');
  useEffect(() => {
    if (user?.role === 'owner')
      api
        .ownerListings()
        .then((r) => setListings(r.listings))
        .catch((e) => setError(e.message));
  }, [user, revision]);
  return (
    <ScrollView contentContainerStyle={s.content}>
      <Text style={s.eyebrow}>CLEAR DETAILS. BETTER BEGINNINGS.</Text>
      <Text style={s.h1}>Your owner studio.</Text>
      <ErrorNote message={error} />
      {user?.role !== 'owner' ? (
        <Empty title="For property owners.">
          <Button onPress={() => setTab('Account')}>Open account</Button>
        </Empty>
      ) : (
        <>
          <Button onPress={() => editListing(null)}>Add a stay</Button>
          {!listings ? (
            <ActivityIndicator color={colors.blue} style={{ margin: 30 }} />
          ) : !listings.length ? (
            <Empty title="Your first open door.">
              Add a property with photos and honest costs.
            </Empty>
          ) : (
            listings.map((l) => (
              <View key={l.id} style={s.section}>
                <View style={s.status}>
                  <Text style={s.statusText}>
                    {l.review?.state === 'pending' ? 'Awaiting review' : l.status}
                  </Text>
                </View>
                {l.review?.reason && <Text style={s.small}>Review note: {l.review.reason}</Text>}
                <Text style={s.h3}>{l.title}</Text>
                <Text style={s.small}>
                  {l.locality}, {l.city} · {money(monthlyTotal(l))}/month
                </Text>
                <Button outline onPress={() => editListing(l)} style={{ marginTop: 20 }}>
                  Edit stay
                </Button>
              </View>
            ))
          )}
        </>
      )}
    </ScrollView>
  );
}

export function Compare() {
  const { comparison, compare } = useApp();
  if (!comparison.length)
    return (
      <View style={s.content}>
        <Empty title="Room to compare.">Use the plus button on stays to compare up to three.</Empty>
      </View>
    );
  const rows = [
    ['Known monthly cost', (l) => money(monthlyTotal(l))],
    ['Deposit', (l) => money(l.deposit)],
    ['One-time fees', (l) => money(l.oneTimeFee)],
    ['Utilities', (l) => l.utilities],
    ['Known move-in cost', (l) => money(moveInTotal(l))],
    ['Bedroom occupancy', (l) => l.bedroomOccupants],
    ['Household size', (l) => l.householdSize],
    ['Minimum stay', (l) => `${l.minStayMonths} months`],
    ['Notice', (l) => `${l.noticeDays} days`],
  ];
  return (
    <ScrollView horizontal contentContainerStyle={{ padding: 20, gap: 15 }}>
      {comparison.map((l) => (
        <ScrollView key={l.id} style={{ width: 270 }}>
          <View style={s.section}>
            <Image
              source={{ uri: l.photos[0] }}
              style={{
                height: 150,
                width: '100%',
                borderRadius: 12,
                marginBottom: 20,
              }}
            />
            <Text style={s.h3}>{l.title}</Text>
            <Text style={[s.small, { marginBottom: 20 }]}>
              {l.locality}, {l.city}
            </Text>
            {rows.map(([label, value]) => (
              <CostRow key={label} label={label} value={value(l)} />
            ))}
            <Button outline onPress={() => compare(l)}>
              Remove from comparison
            </Button>
          </View>
        </ScrollView>
      ))}
    </ScrollView>
  );
}

const empty = {
  title: '',
  description: '',
  city: '',
  locality: '',
  type: 'Private room',
  rent: '',
  maintenance: 0,
  deposit: 0,
  oneTimeFee: 0,
  utilities: 'Not provided',
  availableFrom: '',
  minStayMonths: 1,
  noticeDays: 30,
  amenities: [],
  photos: [],
  bedroomOccupants: 1,
  householdSize: 1,
  bathrooms: 1,
  householdNotes: '',
  houseRules: '',
  status: 'draft',
};
export function ListingEditor({ initial, close }) {
  const { refresh, notify } = useApp(),
    [value, setValue] = useState(() => ({
      ...(initial ? listingInput(initial) : empty),
      photos: (initial?.photos || []).join('\n'),
    })),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const set = (key, v) => setValue((old) => ({ ...old, [key]: v }));
  async function save() {
    setError('');
    const parsed = listingSchema.safeParse({
      ...value,
      photos: value.photos
        .split('\n')
        .map((v) => v.trim())
        .filter(Boolean),
    });
    if (!parsed.success) {
      setError(parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n'));
      return;
    }
    setBusy(true);
    try {
      await api.saveListing(parsed.data, initial?.id);
      refresh();
      notify('Your listing has been saved.');
      close();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  const field = (key, label, numeric = false, multiline = false) => (
    <Field
      key={key}
      label={label}
      value={value[key]}
      onChangeText={(v) => set(key, v)}
      keyboardType={numeric ? 'numeric' : 'default'}
      multiline={multiline}
    />
  );
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{ flex: 1 }}
    >
      <ScrollView contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
        <Text style={[s.small, { marginBottom: 20 }]}>
          All household details are labelled owner-provided. Do not publish other residents’ names,
          contacts, documents, or private routines.
        </Text>
        <View style={s.section}>
          <Text style={s.h2}>The place itself</Text>
          {field('title', 'Listing title')}
          {field('city', 'City')}
          {field('locality', 'Neighbourhood / locality')}
          <Choices
            label="Kind of stay"
            values={STAY_TYPES}
            value={value.type}
            onChange={(v) => set('type', v)}
          />
          <Choices
            label="Visibility — published requests staff review on the live platform"
            values={['draft', 'published', 'archived']}
            value={value.status}
            onChange={(v) => set('status', v)}
          />
          {field('description', 'Description', false, true)}
          {field('photos', 'Photo URLs — one HTTPS URL per line', false, true)}
        </View>
        <View style={s.section}>
          <Text style={s.h2}>Every cost, clearly.</Text>
          {field('rent', 'Base monthly rent (₹)', true)}
          {field('maintenance', 'Monthly maintenance (₹)', true)}
          {field('deposit', 'Refundable deposit (₹)', true)}
          {field('oneTimeFee', 'One-time fees (₹)', true)}
          <Choices
            label="Utilities"
            values={['Not provided', 'Included', 'Metered separately']}
            value={value.utilities}
            onChange={(v) => set('utilities', v)}
          />
        </View>
        <View style={s.section}>
          <Text style={s.h2}>Sharing & everyday life</Text>
          {field('bedroomOccupants', 'People per bedroom, including new resident', true)}
          {field('householdSize', 'Total people in the home', true)}
          {field('bathrooms', 'Bathrooms', true)}
          {field('householdNotes', 'Household and common spaces', false, true)}
          {field('houseRules', 'House rules', false, true)}
          <Choices
            label="Amenities"
            values={AMENITIES}
            value={value.amenities}
            onChange={(v) => set('amenities', v)}
            multiple
          />
        </View>
        <View style={s.section}>
          <Text style={s.h2}>Practical details</Text>
          {field('availableFrom', 'Available from (YYYY-MM-DD)')}
          {field('minStayMonths', 'Minimum stay in months', true)}
          {field('noticeDays', 'Notice period in days', true)}
        </View>
        <ErrorNote message={error} />
        <Button disabled={busy} onPress={save}>
          {busy ? 'Saving…' : 'Save listing'}
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function NativeReport({ listing }) {
  const { user } = useApp();
  const [open, setOpen] = useState(false),
    [category, setCategory] = useState('fake-listing'),
    [message, setMessage] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [sent, setSent] = useState(false);
  if (!user || user.id === listing.ownerId) return null;
  return (
    <View style={{ marginTop: 24 }}>
      <Button outline onPress={() => setOpen(!open)}>
        {open ? 'Close report form' : 'Report this stay'}
      </Button>
      {open && (
        <>
          <Text style={[s.small, { marginVertical: 16 }]}>
            Reports go privately to staff. For immediate danger, contact local emergency services.
            Confirm your email in Account before reporting.
          </Text>
          {sent ? (
            <Text accessibilityRole="alert" style={s.body}>
              Report received. It has not been shared with the owner.
            </Text>
          ) : (
            <>
              <Choices
                label="Report category"
                values={['fake-listing', 'incorrect-price', 'misleading-photos', 'safety', 'other']}
                value={category}
                onChange={setCategory}
              />
              <Field
                label="What did you notice? (20–1500 characters)"
                value={message}
                onChangeText={setMessage}
                multiline
                maxLength={1500}
              />
              <ErrorNote message={error} />
              <Button
                disabled={busy}
                onPress={async () => {
                  if (busy) return;
                  setBusy(true);
                  setError('');
                  try {
                    await api.reportListing(listing.id, { category, message });
                    setSent(true);
                  } catch (e) {
                    setError(e.message);
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {busy ? 'Sending…' : 'Send private report'}
              </Button>
            </>
          )}
        </>
      )}
    </View>
  );
}
