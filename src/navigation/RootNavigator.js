import { View, ActivityIndicator, Text } from "react-native";
import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useAuth } from "../context/AuthContext";
import { colors } from "../config/theme";

import LoginScreen from "../screens/LoginScreen";
import HomeScreen from "../screens/HomeScreen";
import HistoryScreen from "../screens/HistoryScreen";
import TeamScreen from "../screens/TeamScreen";
import ApprovalsScreen from "../screens/ApprovalsScreen";
import HolidaysScreen from "../screens/HolidaysScreen";
import ProfileScreen from "../screens/ProfileScreen";
import OfficeLocationsScreen from "../screens/OfficeLocationsScreen";
import NotificationSettingsScreen from "../screens/NotificationSettingsScreen";
import PersonDetailScreen from "../screens/PersonDetailScreen";
import ReentriesScreen from "../screens/ReentriesScreen";
import { TEAM_VIEW_ROLES, APPROVER_ROLES } from "../config/roles";

const Tab = createBottomTabNavigator();
const ProfileStack = createNativeStackNavigator();
const TeamStack = createNativeStackNavigator();

// Simple text glyphs instead of an icon-font dependency, to keep the app light.
const ICONS = { Home: "⌂", History: "≡", Team: "☰", Approvals: "✓", Holidays: "★", Profile: "☺" };

function TabIcon({ label, focused }) {
  return <Text style={{ fontSize: 19, color: focused ? colors.orange : colors.textMuted }}>{ICONS[label]}</Text>;
}

function ProfileStackScreen() {
  return (
    <ProfileStack.Navigator screenOptions={{ headerStyle: { backgroundColor: colors.navy }, headerTintColor: colors.white, headerTitleStyle: { fontWeight: "700" } }}>
      <ProfileStack.Screen name="ProfileMain" component={ProfileScreen} options={{ title: "My Profile" }} />
      <ProfileStack.Screen name="OfficeLocations" component={OfficeLocationsScreen} options={{ title: "Office Locations" }} />
      <ProfileStack.Screen name="NotificationSettings" component={NotificationSettingsScreen} options={{ title: "Notification Settings" }} />
    </ProfileStack.Navigator>
  );
}

function TeamStackScreen() {
  return (
    <TeamStack.Navigator screenOptions={{ headerStyle: { backgroundColor: colors.navy }, headerTintColor: colors.white, headerTitleStyle: { fontWeight: "700" } }}>
      <TeamStack.Screen name="TeamMain" component={TeamScreen} options={{ title: "Team Attendance" }} />
      <TeamStack.Screen name="Reentries" component={ReentriesScreen} options={{ title: "Re-entries" }} />
      <TeamStack.Screen name="PersonDetail" component={PersonDetailScreen} options={({ route }) => ({ title: route.params.user.full_name })} />
    </TeamStack.Navigator>
  );
}

function AppTabs() {
  const { user } = useAuth();
  const showTeam = TEAM_VIEW_ROLES.includes(user.role);
  const showApprovals = APPROVER_ROLES.includes(user.role);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerStyle: { backgroundColor: colors.navy },
        headerTintColor: colors.white,
        headerTitleStyle: { fontWeight: "700" },
        tabBarActiveTintColor: colors.orange,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarIcon: ({ focused }) => <TabIcon label={route.name} focused={focused} />,
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: "Attendance", tabBarLabel: "Home" }} />
      <Tab.Screen name="History" component={HistoryScreen} options={{ title: "My History", tabBarLabel: "History" }} />
      {showTeam && <Tab.Screen name="Team" component={TeamStackScreen} options={{ title: "Team Attendance", tabBarLabel: "Team", headerShown: false }} />}
      {showApprovals && <Tab.Screen name="Approvals" component={ApprovalsScreen} options={{ title: "Regularization Requests", tabBarLabel: "Approvals" }} />}
      <Tab.Screen name="Holidays" component={HolidaysScreen} options={{ title: "Holidays" }} />
      <Tab.Screen name="Profile" component={ProfileStackScreen} options={{ title: "My Profile", tabBarLabel: "Profile", headerShown: false }} />
    </Tab.Navigator>
  );
}

export default function RootNavigator() {
  const { user, booting } = useAuth();

  if (booting) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.navy }}>
        <ActivityIndicator color={colors.white} size="large" />
      </View>
    );
  }

  return <NavigationContainer>{user ? <AppTabs /> : <LoginScreen />}</NavigationContainer>;
}
