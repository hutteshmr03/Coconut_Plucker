import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, ScrollView, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { professionalAPI, servicesAPI } from '../../services/api';
import { Card, InputField, PrimaryButton, TalukaChipPicker, LoadingSpinner } from '../../components/ui';

export function ProProfileScreen() {
  const { user, logout, refreshUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState('');
  const [taluka, setTaluka] = useState('North Goa');
  const [experienceYears, setExperienceYears] = useState('0');
  const [services, setServices] = useState([]);
  const [selectedSkills, setSelectedSkills] = useState([]);

  const loadData = useCallback(async () => {
    try {
      const [prof, svcs] = await Promise.all([
        professionalAPI.getProfile().catch(() => null),
        servicesAPI.getActiveServices().catch(() => []),
      ]);
      if (prof) {
        setFullName(prof.full_name || user?.full_name || '');
        setTaluka(prof.taluka || user?.taluka || 'North Goa');
        setExperienceYears(String(prof.experience_years ?? 0));
        const skillsArr = Array.isArray(prof.skills)
          ? prof.skills.map((s) => (typeof s === 'object' ? s.id : s))
          : [];
        setSelectedSkills(skillsArr);
      } else {
        setFullName(user?.full_name || '');
        setTaluka(user?.taluka || 'North Goa');
      }
      setServices(Array.isArray(svcs) ? svcs : []);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const toggleSkill = (svcId) => {
    setSelectedSkills((prev) =>
      prev.includes(svcId) ? prev.filter((id) => id !== svcId) : [...prev, svcId]
    );
  };

  const handleSave = async () => {
    if (!fullName.trim()) {
      Alert.alert('Required', 'Please enter your full name.');
      return;
    }
    setSaving(true);
    try {
      await professionalAPI.updateProfile({
        full_name: fullName.trim(),
        taluka,
        experience_years: Number(experienceYears) || 0,
      });
      await professionalAPI.updateSkills(selectedSkills);
      await refreshUser();
      Alert.alert('Saved', 'Your climber profile & service capabilities are updated.');
    } catch (err) {
      Alert.alert('Save Failed', err.message || 'Could not update profile.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading profile & skills..." />;

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Card>
        <Text style={styles.title}>Climber Profile & Service Area</Text>
        <Text style={styles.sub}>Keep your Goa Taluka zone and climbing capabilities up to date.</Text>

        <InputField label="Full Name" value={fullName} onChangeText={setFullName} placeholder="Climber name" />
        <InputField label="Mobile Number" value={user?.phone || ''} editable={false} />
        <InputField
          label="Years of Experience"
          value={experienceYears}
          onChangeText={(t) => setExperienceYears(t.replace(/\D/g, ''))}
          keyboardType="numeric"
        />

        <Text style={styles.fieldLbl}>Primary Operating Taluka</Text>
        <TalukaChipPicker value={taluka} onChange={setTaluka} />
      </Card>

      <Card style={{ marginTop: 14 }}>
        <Text style={styles.title}>Trained Services & Skills</Text>
        <Text style={styles.sub}>Select every tree care service you are certified to handle.</Text>

        {services.map((svc) => {
          const checked = selectedSkills.includes(svc.id);
          return (
            <TouchableOpacity
              key={svc.id}
              style={[styles.skillRow, checked && styles.skillRowActive]}
              onPress={() => toggleSkill(svc.id)}
            >
              <View style={[styles.checkbox, checked && styles.checkboxChecked]}>
                {checked && <Ionicons name="checkmark" size={14} color="#FFF" />}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.skillName}>{svc.name}</Text>
                <Text style={styles.skillRate}>
                  ₹{Number(svc.base_rate || 0).toFixed(0)} / {svc.unit || 'tree'}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}

        <PrimaryButton
          title="Save Profile & Skills"
          variant="teal"
          loading={saving}
          onPress={handleSave}
          style={{ marginTop: 10 }}
        />
      </Card>

      <PrimaryButton
        title="Sign Out"
        variant="ghost"
        onPress={logout}
        style={{ marginTop: 14 }}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: COLORS.cream },
  content: { padding: 14, paddingBottom: 32 },
  title: { fontSize: 16.5, fontWeight: '800', color: COLORS.ink, marginBottom: 4 },
  sub: { fontSize: 12.5, color: COLORS.inkSoft, marginBottom: 14 },
  fieldLbl: { fontSize: 13, fontWeight: '700', color: COLORS.ink, marginBottom: 6, marginTop: 4 },
  skillRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.line,
    backgroundColor: COLORS.cream,
    marginBottom: 8,
  },
  skillRowActive: { borderColor: COLORS.teal, backgroundColor: '#EDF7F5' },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: COLORS.inkSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: COLORS.teal, borderColor: COLORS.teal },
  skillName: { fontSize: 13.5, fontWeight: '700', color: COLORS.ink },
  skillRate: { fontSize: 12, color: COLORS.inkSoft, marginTop: 1 },
});
