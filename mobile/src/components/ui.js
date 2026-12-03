import React, { forwardRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Eye, EyeOff } from 'lucide-react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { COLORS, FONTS, STATUS_COLORS, TALUKAS, useThemeColors } from '../theme/colors';
import { useLanguage } from '../context/LanguageContext';

export function Card({ children, style }) {
  const c = useThemeColors();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: c.paper, borderColor: c.line },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function FormScrollView({
  children,
  style,
  contentContainerStyle,
  bottomOffset = 44,
  ...props
}) {
  return (
    <KeyboardAwareScrollView
      style={style}
      contentContainerStyle={contentContainerStyle}
      bottomOffset={bottomOffset}
      extraKeyboardSpace={18}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
      {...props}
    >
      {children}
    </KeyboardAwareScrollView>
  );
}

export function Badge({ status, label }) {
  const cfg = STATUS_COLORS[status] || {
    bg: 'rgba(91, 107, 120, 0.12)',
    text: '#5B6B78',
    label: status || 'Unknown',
  };
  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg }]}>
      <Text style={[styles.badgeText, { color: cfg.text }]}>{label || cfg.label}</Text>
    </View>
  );
}

export function PrimaryButton({
  title,
  onPress,
  loading = false,
  disabled = false,
  variant = 'teal', // 'primary' | 'teal' | 'gold' | 'ghost' | 'danger' | 'navy' | 'secondary'
  size = 'md', // 'sm' | 'md' | 'lg'
  icon: Icon,
  iconPosition = 'left', // 'left' | 'right'
  style,
  textStyle,
}) {
  const c = useThemeColors();
  const isInactive = disabled || loading;

  const isPrimary = variant === 'primary' || variant === 'teal';
  const isSecondaryDisabled = isInactive && (variant === 'secondary' || variant === 'disabled');

  let bg = c.teal;
  let txtColor = '#FFFFFF';
  let borderWidth = 0;
  let borderColor = 'transparent';

  if (variant === 'navy') {
    bg = c.navy;
  } else if (variant === 'gold') {
    bg = c.gold;
    txtColor = c.navyDeep;
  } else if (variant === 'ghost') {
    bg = 'transparent';
    txtColor = c.ink;
    borderWidth = 1;
    borderColor = c.line;
  } else if (variant === 'danger') {
    bg = 'transparent';
    txtColor = c.danger;
    borderWidth = 1;
    borderColor = 'rgba(179, 64, 44, 0.35)';
  } else if (variant === 'secondary') {
    bg = isInactive ? c.disabledBg : c.paper;
    txtColor = isInactive ? c.disabledText : c.ink;
    borderWidth = isInactive ? 0 : 1;
    borderColor = c.line;
  }

  const computedOpacity = isSecondaryDisabled ? 0.7 : isInactive ? 0.45 : 1;

  const padY = size === 'sm' ? 9 : size === 'lg' ? 12 : 10;
  const padX = size === 'sm' ? 14 : size === 'lg' ? 24 : 16;
  const fontSize = size === 'sm' ? 12.5 : size === 'lg' ? 15 : 14;
  const lineHeight = size === 'sm' ? 18 : size === 'lg' ? 22 : 20;
  const iconSize = size === 'sm' ? 14 : size === 'lg' ? 18 : 16;
  const iconColor = isInactive && isPrimary ? c.disabledText : txtColor;

  return (
    <Pressable
      onPress={onPress}
      disabled={isInactive}
      hitSlop={4}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: isInactive && isPrimary ? c.disabledBg : bg,
          borderWidth,
          borderColor,
          paddingVertical: padY,
          paddingHorizontal: padX,
          borderRadius: size === 'sm' ? 6 : size === 'lg' ? 10 : 8,
          minHeight: size === 'sm' ? 44 : size === 'lg' ? 48 : 44,
          opacity: pressed && !isInactive ? 0.86 : isInactive && isPrimary ? 0.7 : computedOpacity,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={txtColor} />
      ) : (
        <View style={styles.btnInner}>
          {Icon && iconPosition === 'left' ? <Icon size={iconSize} color={iconColor} /> : null}
          <Text
            style={[
              styles.btnText,
              {
                color: iconColor,
                fontSize,
                lineHeight,
              },
              textStyle,
            ]}
          >
            {title}
          </Text>
          {Icon && iconPosition === 'right' ? <Icon size={iconSize} color={iconColor} /> : null}
        </View>
      )}
    </Pressable>
  );
}

export const InputField = forwardRef(function InputField(
  {
    label,
    value,
    onChangeText,
    placeholder,
    keyboardType = 'default',
    secureTextEntry = false,
    multiline = false,
    maxLength,
    editable = true,
    required = false,
    error,
    returnKeyType = 'done',
    onSubmitEditing,
    blurOnSubmit = true,
    autoCapitalize,
    autoCorrect,
  },
  ref
) {
  const c = useThemeColors();
  const [revealed, setRevealed] = useState(false);

  const isPassword = Boolean(secureTextEntry);
  const effectiveAutoCapitalize =
    autoCapitalize ??
    (isPassword || keyboardType === 'phone-pad' || keyboardType === 'number-pad' || keyboardType === 'numeric'
      ? 'none'
      : 'sentences');
  const effectiveAutoCorrect =
    autoCorrect ?? !(isPassword || keyboardType === 'phone-pad' || keyboardType === 'number-pad' || keyboardType === 'numeric');

  return (
    <View style={styles.fieldWrap}>
      {!!label && (
        <Text style={[styles.fieldLabel, { color: c.inkSoft }]}>
          {label}
          {required ? <Text style={{ color: c.danger }}> *</Text> : null}
        </Text>
      )}
      <View
        style={[
          styles.inputBox,
          {
            backgroundColor: editable ? c.cream : c.creamDark,
            borderColor: error ? c.danger : c.line,
          },
          multiline && { minHeight: 86, alignItems: 'flex-start' },
        ]}
      >
        <TextInput
          ref={ref}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={c.inkMuted}
          keyboardType={keyboardType}
          secureTextEntry={isPassword && !revealed}
          multiline={multiline}
          maxLength={maxLength}
          editable={editable}
          returnKeyType={multiline ? 'default' : returnKeyType}
          onSubmitEditing={onSubmitEditing}
          blurOnSubmit={multiline ? false : blurOnSubmit}
          autoCapitalize={effectiveAutoCapitalize}
          autoCorrect={effectiveAutoCorrect}
          style={[
            styles.inputInner,
            { color: editable ? c.ink : c.inkSoft },
            multiline && { minHeight: 74, textAlignVertical: 'top', paddingVertical: 10 },
          ]}
        />
        {isPassword && (
          <Pressable
            onPress={() => setRevealed((p) => !p)}
            style={styles.eyeToggleBtn}
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
          >
            {revealed ? (
              <EyeOff size={18} color={c.inkSoft} />
            ) : (
              <Eye size={18} color={c.inkSoft} />
            )}
          </Pressable>
        )}
      </View>
      {!!error && <Text style={[styles.errText, { color: c.danger }]}>{error}</Text>}
    </View>
  );
});

export function TalukaChipPicker({ label, value, onChange, includeAll = false }) {
  const c = useThemeColors();
  const { t } = useLanguage();
  const list = includeAll ? ['All Talukas', ...TALUKAS] : TALUKAS;

  const translateTaluka = (item) => {
    if (item === 'North Goa') return t('taluka_north_goa', 'North Goa');
    if (item === 'South Goa') return t('taluka_south_goa', 'South Goa');
    if (item === 'Kushavati') return t('taluka_kushavati', 'Kushavati');
    return t('taluka_all', 'All Talukas');
  };

  return (
    <View style={styles.fieldWrap}>
      {!!label && <Text style={[styles.fieldLabel, { color: c.inkSoft }]}>{label}</Text>}
      <View style={styles.chipRow}>
        {list.map((item) => {
          const active = value === item;
          return (
            <Pressable
              key={item}
              onPress={() => onChange(item)}
              style={[
                styles.chip,
                {
                  borderColor: active ? c.teal : c.line,
                  backgroundColor: active ? c.tealSoft : c.cream,
                },
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: active ? c.teal : c.inkSoft },
                  active && { fontFamily: FONTS.bodyBold },
                ]}
              >
                {translateTaluka(item)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function EmptyState({ icon, title, message, subtitle, actionLabel, onAction }) {
  const c = useThemeColors();
  const desc = message || subtitle;
  const IconComp = typeof icon === 'function' ? icon : null;
  return (
    <View style={styles.emptyWrap}>
      {IconComp ? (
        <View style={styles.emptyIconWrap}>
          <IconComp size={36} color={c.inkSoft} />
        </View>
      ) : typeof icon === 'string' && icon.length <= 4 ? (
        <Text style={{ fontSize: 36, lineHeight: 44, marginBottom: 8 }}>{icon}</Text>
      ) : null}
      <Text style={[styles.emptyTitle, { color: c.ink }]}>{title}</Text>
      {!!desc && <Text style={[styles.emptyMsg, { color: c.inkSoft }]}>{desc}</Text>}
      {!!actionLabel && onAction && (
        <PrimaryButton title={actionLabel} onPress={onAction} style={{ marginTop: 14 }} />
      )}
    </View>
  );
}

export function LoadingSpinner({ label = 'Loading...' }) {
  const c = useThemeColors();
  return (
    <View style={[styles.loadingWrap, { backgroundColor: c.cream }]}>
      <ActivityIndicator size="large" color={c.teal} />
      <Text style={[styles.loadingText, { color: c.inkSoft }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 12,
    padding: 18,
    marginBottom: 14,
    borderWidth: 1,
    shadowColor: COLORS.navy,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  badgeText: {
    fontSize: 11.5,
    lineHeight: 16,
    fontFamily: FONTS.bodyBold,
    textTransform: 'capitalize',
  },
  btn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnText: {
    fontFamily: FONTS.bodySemi,
  },
  fieldWrap: {
    marginBottom: 16,
  },
  fieldLabel: {
    fontSize: 12,
    lineHeight: 17,
    fontFamily: FONTS.bodyBold,
    color: COLORS.inkSoft,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    minHeight: 44,
    paddingLeft: 14,
    paddingRight: 8,
  },
  inputInner: {
    flex: 1,
    minHeight: 42,
    paddingVertical: 10,
    fontSize: 14.5,
    lineHeight: 20,
    fontFamily: FONTS.body,
  },
  eyeToggleBtn: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errText: {
    fontSize: 12,
    lineHeight: 17,
    fontFamily: FONTS.bodyMedium,
    marginTop: 4,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    justifyContent: 'center',
  },
  chipText: {
    fontSize: 13,
    lineHeight: 18,
    fontFamily: FONTS.bodySemi,
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 38,
    paddingHorizontal: 20,
  },
  emptyIconWrap: {
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 17,
    lineHeight: 23,
    fontFamily: FONTS.display,
    textAlign: 'center',
  },
  emptyMsg: {
    fontSize: 14.5,
    lineHeight: 21,
    fontFamily: FONTS.body,
    textAlign: 'center',
    marginTop: 4,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
    gap: 12,
  },
  loadingText: {
    fontSize: 14.5,
    lineHeight: 20,
    fontFamily: FONTS.bodyMedium,
  },
});
