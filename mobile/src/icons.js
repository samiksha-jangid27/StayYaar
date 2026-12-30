import React from 'react';
import { Image } from 'react-native';

function icon(source, filledSource = source) {
  return function StaticIcon({ size = 24, color = '#18213A', fill, style }) {
    return (
      <Image
        source={fill && fill !== 'none' ? filledSource : source}
        accessible={false}
        resizeMode="contain"
        style={[{ width: size, height: size, tintColor: color }, style]}
      />
    );
  };
}
export const Search = icon(require('../assets/icons/search.png'));
export const Heart = icon(
  require('../assets/icons/heart.png'),
  require('../assets/icons/heart-filled.png'),
);
export const MessagesSquare = icon(require('../assets/icons/messages-square.png'));
export const UserRound = icon(require('../assets/icons/user-round.png'));
export const House = icon(require('../assets/icons/house.png'));
export const DoorOpen = icon(require('../assets/icons/door-open.png'));
export const Columns3 = icon(require('../assets/icons/columns-3.png'));
export const MapPin = icon(require('../assets/icons/map-pin.png'));
export const Plus = icon(require('../assets/icons/plus.png'));
export const Check = icon(require('../assets/icons/check.png'));
