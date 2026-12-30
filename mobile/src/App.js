import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View,
  Text,
  Pressable,
  Modal,
  Platform,
  ActivityIndicator,
  AccessibilityInfo,
  Animated,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Search, Heart, MessagesSquare, UserRound, House, DoorOpen, Columns3 } from './icons';
import { api, session, restoreSession, saveSession } from './session';
import { AppContext } from './context';
import { Explore, Saved, Inbox, Account, Studio, Detail, Compare, ListingEditor } from './screens';
import { colors, styles as s } from './ui';

export default function App() {
  const [tab, setTab] = useState('Explore'),
    [user, setUser] = useState(null),
    [favorites, setFavorites] = useState([]),
    [loading, setLoading] = useState(true),
    [notice, setNotice] = useState(''),
    [selected, setSelected] = useState(null),
    [comparison, setComparison] = useState([]),
    [showCompare, setShowCompare] = useState(false),
    [editor, setEditor] = useState(null),
    [revision, setRevision] = useState(0),
    [motion, setMotion] = useState(false);
  const [entry] = useState(() => new Animated.Value(1));
  const account = useRef(null);
  const pendingFavorites = useRef(new Set());
  const clearAccount = useCallback(() => {
    account.current = null;
    setUser(null);
    setFavorites([]);
    setSelected(null);
    setEditor(null);
    setShowCompare(false);
  }, []);
  useEffect(
    () =>
      session.subscribe(({ reason, hadToken }) => {
        const hadAccount = Boolean(account.current) || hadToken;
        clearAccount();
        if (hadAccount) setTab('Account');
        if (reason === 'storage-error')
          setNotice('Saved sign-in could not be updated. Please try signing in again.');
        else if (hadAccount) setNotice('Your session has expired. Please sign in again.');
      }),
    [clearAccount],
  );
  useEffect(() => {
    let active = true;
    let version;
    restoreSession()
      .then(() => {
        version = session.getVersion();
        return api.me();
      })
      .then(async (r) => {
        if (active && version === session.getVersion()) {
          account.current = r.user;
          setUser(r.user);
        }
        const f = await api.favorites();
        if (active && version === session.getVersion()) setFavorites(f.listings);
      })
      .catch((e) => {
        if (active && e.status !== 401)
          setNotice('Cannot reach StayYaar. Check your connection and API address.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (active) setMotion(!reduced);
    });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (!motion) return;
    entry.setValue(0);
    Animated.timing(entry, {
      toValue: 1,
      duration: 450,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [motion, entry]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 6000);
    return () => clearTimeout(timer);
  }, [notice]);
  async function authenticate(result) {
    await saveSession(result.token);
    const version = session.getVersion();
    account.current = result.user;
    setUser(result.user);
    setFavorites([]);
    setTab(result.user.role === 'owner' ? 'Studio' : 'Saved');
    try {
      const f = await api.favorites();
      if (version === session.getVersion()) setFavorites(f.listings);
    } catch (error) {
      if (version === session.getVersion() && error.status !== 401)
        setNotice('You are signed in, but your saved stays could not load. Please try again.');
    }
  }
  async function refreshAccount() {
    const version = session.getVersion();
    const result = await api.me();
    if (version === session.getVersion()) {
      account.current = result.user;
      setUser(result.user);
    }
    return result.user;
  }
  async function clearLocalSession() {
    try {
      await saveSession(null);
    } finally {
      clearAccount();
      setTab('Account');
    }
  }
  async function logout() {
    let revoked = true;
    try {
      await api.logout();
    } catch (e) {
      revoked = false;
      if (Platform.OS === 'web') {
        setNotice(e.message);
        return;
      }
    }
    let removed = true;
    try {
      await saveSession(null);
    } catch {
      removed = false;
    }
    clearAccount();
    setTab('Explore');
    if (!removed)
      setNotice(
        'Saved sign-in could not be removed. Please retry signing out after reopening the app.',
      );
    else if (!revoked)
      setNotice(
        'Signed out on this device. The server could not confirm revocation of this session.',
      );
  }
  async function favorite(listing) {
    if (!user) {
      setSelected(null);
      setTab('Account');
      setNotice('Sign in to save your favourite stays.');
      return;
    }
    if (pendingFavorites.current.has(listing.id)) return;
    pendingFavorites.current.add(listing.id);
    const saved = favorites.some((l) => l.id === listing.id),
      version = session.getVersion();
    const update = (save) =>
      setFavorites((previous) =>
        save
          ? [listing, ...previous.filter((l) => l.id !== listing.id)]
          : previous.filter((l) => l.id !== listing.id),
      );
    update(!saved);
    try {
      await api.favorite(listing.id, !saved);
    } catch (error) {
      if (version === session.getVersion()) {
        update(saved);
        setNotice(error.message);
      }
    } finally {
      pendingFavorites.current.delete(listing.id);
    }
  }

  function compare(listing) {
    if (comparison.some((l) => l.id === listing.id))
      setComparison((old) => old.filter((l) => l.id !== listing.id));
    else if (comparison.length === 3) setNotice('Compare up to three stays at a time.');
    else setComparison((old) => [...old, listing]);
  }
  const context = {
    tab,
    setTab,
    user,
    favorites,
    loading,
    notify: setNotice,
    authenticate,
    refreshAccount,
    clearLocalSession,
    logout,
    favorite,
    comparison,
    compare,
    openStay: setSelected,
    editListing: (listing) => setEditor({ listing }),
    revision,
    refresh: () => setRevision((r) => r + 1),
  };
  const tabs = [
    ['Explore', Search],
    ['Saved', Heart],
    ['Inbox', MessagesSquare],
    ...(user?.role === 'owner' ? [['Studio', House]] : []),
    ['Account', UserRound],
  ];
  return (
    <SafeAreaProvider>
      <AppContext.Provider value={context}>
        <SafeAreaView style={s.screen} edges={['top', 'bottom']}>
          <StatusBar style="dark" />
          <View style={s.header}>
            <View style={s.row}>
              <DoorOpen size={26} color={colors.blue} />
              <Text style={s.brand}>StayYaar.</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Compare ${comparison.length} stays`}
              onPress={() => setShowCompare(true)}
              style={s.row}
            >
              <Columns3 size={20} color={colors.ink} />
              <Text style={{ color: colors.ink, fontSize: 13 }}>({comparison.length})</Text>
            </Pressable>
          </View>
          <Animated.View
            style={{
              flex: 1,
              opacity: entry,
              transform: [
                {
                  translateY: entry.interpolate({
                    inputRange: [0, 1],
                    outputRange: [10, 0],
                  }),
                },
              ],
            }}
          >
            {loading ? (
              <ActivityIndicator color={colors.blue} style={{ margin: 50 }} />
            ) : tab === 'Explore' ? (
              <Explore />
            ) : tab === 'Saved' ? (
              <Saved />
            ) : tab === 'Inbox' ? (
              <Inbox />
            ) : tab === 'Studio' ? (
              <Studio />
            ) : (
              <Account />
            )}
          </Animated.View>
          {notice && (
            <Pressable accessibilityRole="alert" onPress={() => setNotice('')} style={s.notice}>
              <Text style={s.noticeText}>{notice}</Text>
            </Pressable>
          )}
          <View style={s.tabs}>
            {tabs.map(([name, Icon]) => (
              <Pressable
                key={name}
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === name }}
                accessibilityLabel={name}
                onPress={() => setTab(name)}
                style={s.tab}
              >
                <Icon size={22} color={tab === name ? colors.blue : colors.muted} />
                <Text style={[s.tabText, { color: tab === name ? colors.blue : colors.muted }]}>
                  {name}
                </Text>
              </Pressable>
            ))}
          </View>
        </SafeAreaView>
        <Modal
          visible={Boolean(selected)}
          animationType={motion ? 'slide' : 'none'}
          onRequestClose={() => setSelected(null)}
        >
          <SafeAreaView style={s.screen}>
            <View style={s.modalHeader}>
              <Text style={s.h3}>A closer look.</Text>
              <Pressable accessibilityRole="button" onPress={() => setSelected(null)}>
                <Text style={s.close}>Close</Text>
              </Pressable>
            </View>
            {selected && <Detail listing={selected} close={() => setSelected(null)} />}
          </SafeAreaView>
        </Modal>
        <Modal
          visible={showCompare}
          animationType={motion ? 'slide' : 'none'}
          onRequestClose={() => setShowCompare(false)}
        >
          <SafeAreaView style={s.screen}>
            <View style={s.modalHeader}>
              <Text style={s.h3}>Side by side.</Text>
              <Pressable accessibilityRole="button" onPress={() => setShowCompare(false)}>
                <Text style={s.close}>Close</Text>
              </Pressable>
            </View>
            <Compare />
          </SafeAreaView>
        </Modal>
        <Modal
          visible={Boolean(editor)}
          animationType={motion ? 'slide' : 'none'}
          onRequestClose={() => setEditor(null)}
        >
          <SafeAreaView style={s.screen}>
            <View style={s.modalHeader}>
              <Text style={s.h3}>
                {editor?.listing ? 'Refresh your stay.' : 'A new open door.'}
              </Text>
              <Pressable accessibilityRole="button" onPress={() => setEditor(null)}>
                <Text style={s.close}>Cancel</Text>
              </Pressable>
            </View>
            {editor && <ListingEditor initial={editor.listing} close={() => setEditor(null)} />}
          </SafeAreaView>
        </Modal>
      </AppContext.Provider>
    </SafeAreaProvider>
  );
}
