import React from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
export const colors = {
  blue: '#294BEB',
  ink: '#18213A',
  cream: '#FFF9ED',
  muted: '#667080',
  honey: '#F8E6A7',
  line: '#E2E3DD',
};
export function Button({
  children,
  onPress,
  outline = false,
  disabled = false,
  style,
  accessibilityLabel,
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        outline && styles.outline,
        style,
        { opacity: disabled ? 0.45 : pressed ? 0.75 : 1 },
      ]}
    >
      <Text style={[styles.buttonText, outline && { color: colors.ink }]}>{children}</Text>
    </Pressable>
  );
}
export function Field({ label, value, onChangeText, multiline = false, ...props }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={String(value ?? '')}
        onChangeText={onChangeText}
        multiline={multiline}
        placeholderTextColor="#818895"
        style={[styles.input, multiline && { height: 110, textAlignVertical: 'top' }]}
        {...props}
      />
    </View>
  );
}
export function Choices({ label, values, value, onChange, multiple = false }) {
  return (
    <View style={styles.field}>
      {label && <Text style={styles.label}>{label}</Text>}
      <View style={styles.chips}>
        {values.map((v) => {
          const active = multiple ? value.includes(v) : value === v;
          return (
            <Pressable
              key={v}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() =>
                onChange(multiple ? (active ? value.filter((i) => i !== v) : [...value, v]) : v)
              }
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={[styles.chipText, active && { color: colors.blue, fontWeight: '700' }]}>
                {v || 'All'}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
export function ErrorNote({ message }) {
  return message ? (
    <Text accessibilityRole="alert" style={styles.error}>
      {message}
    </Text>
  ) : null;
}
export function Empty({ title, children }) {
  return (
    <View style={styles.empty}>
      <Text style={styles.h2}>{title}</Text>
      {typeof children === 'string' ? <Text style={styles.body}>{children}</Text> : children}
    </View>
  );
}
export const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.cream },
  content: { padding: 22, paddingBottom: 45 },
  header: {
    paddingHorizontal: 22,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  brand: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -1.5,
    color: colors.ink,
  },
  logoMark: {
    width: 27,
    height: 32,
    borderTopLeftRadius: 15,
    borderTopRightRadius: 15,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: colors.blue,
    marginRight: 8,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  between: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.8,
    color: colors.blue,
    marginBottom: 12,
  },
  h1: {
    fontSize: 43,
    lineHeight: 46,
    fontWeight: '800',
    letterSpacing: -2,
    color: colors.ink,
    marginBottom: 15,
  },
  h2: {
    fontSize: 27,
    lineHeight: 32,
    fontWeight: '700',
    letterSpacing: -0.8,
    color: colors.ink,
    marginBottom: 15,
  },
  h3: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
    color: colors.ink,
    marginBottom: 10,
  },
  body: { fontSize: 16, lineHeight: 25, color: colors.muted },
  small: { fontSize: 13, lineHeight: 20, color: colors.muted },
  button: {
    backgroundColor: colors.blue,
    borderRadius: 12,
    paddingHorizontal: 19,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
    borderWidth: 1,
    borderColor: colors.blue,
  },
  outline: { backgroundColor: 'transparent', borderColor: colors.line },
  buttonText: { fontSize: 15, fontWeight: '700', color: 'white' },
  field: { marginBottom: 18 },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.ink,
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderColor: '#D3D6D5',
    backgroundColor: 'white',
    padding: 14,
    borderRadius: 10,
    fontSize: 16,
    color: colors.ink,
    minHeight: 50,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingVertical: 9,
    paddingHorizontal: 13,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: 'white',
  },
  chipActive: { borderColor: colors.blue, backgroundColor: '#EDF0FF' },
  chipText: { fontSize: 13, color: colors.ink },
  card: {
    backgroundColor: 'white',
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 20,
    marginBottom: 23,
    overflow: 'hidden',
  },
  cardImage: { height: 225, width: '100%' },
  cardBody: { padding: 20 },
  price: {
    fontSize: 25,
    fontWeight: '800',
    color: colors.ink,
    letterSpacing: -1,
  },
  divider: { height: 1, backgroundColor: colors.line, marginVertical: 18 },
  error: {
    backgroundColor: '#FFF0EE',
    color: '#95302B',
    padding: 15,
    borderRadius: 10,
    lineHeight: 22,
    marginVertical: 12,
  },
  empty: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#BCC2CA',
    padding: 25,
    borderRadius: 16,
    marginVertical: 20,
  },
  tabs: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderColor: colors.line,
    backgroundColor: 'white',
    paddingTop: 7,
    paddingBottom: 5,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 8,
    gap: 3,
    minHeight: 50,
  },
  tabText: { fontSize: 11, fontWeight: '600' },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 18,
    borderBottomWidth: 1,
    borderColor: colors.line,
  },
  close: { fontSize: 16, color: colors.blue, fontWeight: '600' },
  section: {
    backgroundColor: 'white',
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    marginVertical: 12,
  },
  costRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 12,
  },
  status: {
    backgroundColor: '#F1EBD7',
    alignSelf: 'flex-start',
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 20,
    marginBottom: 12,
  },
  statusText: { fontSize: 12, color: colors.ink, textTransform: 'capitalize' },
  notice: { backgroundColor: colors.ink, padding: 15 },
  noticeText: { color: 'white', fontSize: 14, lineHeight: 20 },
  hero: {
    backgroundColor: colors.honey,
    borderTopLeftRadius: 120,
    borderTopRightRadius: 120,
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    overflow: 'hidden',
    marginVertical: 20,
  },
  heroImage: { height: 230, width: '100%' },
  heart: {
    position: 'absolute',
    right: 14,
    top: 14,
    backgroundColor: 'white',
    width: 42,
    height: 42,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeTag: {
    position: 'absolute',
    left: 14,
    top: 15,
    backgroundColor: colors.cream,
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
  },
  caption: { fontSize: 11, color: colors.muted, marginTop: 12 },
  link: {
    color: colors.blue,
    fontWeight: '600',
    fontSize: 15,
    paddingVertical: 8,
  },
});
