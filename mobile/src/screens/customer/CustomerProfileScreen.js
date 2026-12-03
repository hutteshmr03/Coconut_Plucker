import React, { useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { customerAPI } from '../../services/api';
import { COLORS } from '../../theme/colors';
import { Card, InputField, PrimaryButton, TalukaChipPicker } from '../../components/ui';

export function CustomerProfileScreen() {
  const { user, updateUser, logout } = useAuth();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [taluka, setTaluka] = useState(user?.taluka || 'North Goa');
  const [address, setAddress] = useState(user?.address || '');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!fullName.trim()) {
      Alert.alert('Validation', 'Full name is required.');
      return;
    }
    setSaving(true);
    try {
      const updated = await customerAPI.updateProfile({
        full_name: fullName.trim(),
        phone: phone.trim(),
        taluka,
        address: address.trim(),
        addresses: user?.addresses,
        addresses_by_taluka: user?.addresses_by_taluka,
      });
      await updateUser(updated);
      Alert.alert('Saved', 'Profile updated successfully.');
    } catch (err) {
      Alert.alert('Error', err.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 32 }}>
      <Card>
        <Text style={styles.cardHeading}>Account & Property Details</Text>
        <InputField label="Full Name" value={fullName} onChangeText={setFullName} />
        <InputField
          label="Phone Number"
          value={phone}
          onChangeText={(t) => setPhone(t.replace(/\D/g, '').slice(0, 10))}
          keyboardType="phone-pad"
          maxLength={10}
        />
        <TalukaChipPicker label="Default Taluka / District" value={taluka} onChange={setTaluka} />
        <InputField label="Default Address" value={address} onChangeText={setAddress} multiline />
        <PrimaryButton title="Save Changes" onPress={handleSave} loading={saving} />
      </Card>

      {user?.addresses_by_taluka && Object.keys(user.addresses_by_taluka).length > 0 && (
        <Card>
          <Text style={styles.cardHeading}>Saved Addresses by Taluka</Text>
          {Object.entries(user.addresses_by_taluka).map(([tName, list]) => (
            <View key={tName} style={{ marginTop: 8 }}>
              <Text style={{ fontWeight: '800', color: COLORS.teal }}>{tName}</Text>
              {(Array.isArray(list) ? list : []).map((a) => (
                <Text key={a} style={{ color: COLORS.inkSoft, fontSize: 13, marginTop: 2 }}>
                  • {a}
                </Text>
              ))}
            </View>
          ))}
        </Card>
      )}

      <PrimaryButton title="Sign Out" variant="danger" onPress={logout} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  cardHeading: { fontSize: 16, fontWeight: '800', color: COLORS.ink, marginBottom: 12 },
});
