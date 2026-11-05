import { Linking } from "react-native";

export function openInMaps(latitude, longitude) {
  return Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`);
}
