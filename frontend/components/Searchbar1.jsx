import {View,Image, TouchableOpacity, TextInput, Keyboard} from "react-native";
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { showMessage } from './feedback';
export default function Searchbar1({drawer,navigation,query,onQueryChange,onSearchSubmit}) {
    // Edge-to-edge (Android 15+): pad below the status bar so the header
    // controls stay visible and tappable.
    const insets = useSafeAreaInsets();
    const showNotificationsUnavailable = () => {
        showMessage('Notifications are not available in this version.');
    };
    const submitSearch = () => {
        // Filtering is live via onChangeText; tapping the magnifier confirms
        // the query (dismisses the keyboard) so the tap has visible effect.
        onSearchSubmit?.(query ?? '');
        Keyboard.dismiss();
    };
    return (
        <View className="w-full bg-blue-600 fixed" style={{ paddingTop: insets.top }}>
        <View className="w-full h-16 flex-row items-center">
            <TouchableOpacity className="h-[50%] w-[11%] m-2" onPress={() => drawer.current?.openDrawer()} accessibilityRole="button" accessibilityLabel="Open menu">
                <Image source={require('../assets/Menubar.png')} className="h-full w-full"/>
            </TouchableOpacity>
            <View className="h-[50%] items-center w-[50%] rounded-3xl flex-row bg-white m-2">
                <TextInput
                    className="m-1.5 h-[100%] w-[73%] text-lg text-black"
                    placeholder={"Search patients"}
                    value={query ?? ''}
                    onChangeText={onQueryChange}
                    onSubmitEditing={submitSearch}
                    returnKeyType="search"
                    accessibilityLabel="Search patients"
                    // Android adds extra font padding inside TextInput, which
                    // clipped glyph tops/bottoms in this fixed-height pill.
                    includeFontPadding={false}
                    textAlignVertical="center"
                />
                <TouchableOpacity
                    className="h-[90%] w-[17%] justify-center items-center"
                    onPress={submitSearch}
                    accessibilityRole="button"
                    accessibilityLabel="Search"
                >
                    <Image source={require('../assets/Search.png')} className="object-contain h-full w-full"/>
                </TouchableOpacity>
            </View>
            <TouchableOpacity className="h-[50%] w-[11%] m-2" onPress={showNotificationsUnavailable} accessibilityRole="button" accessibilityLabel="Notifications">
                <Image source={require('../assets/Bell.png')} className="object-contain h-full w-full"/>
            </TouchableOpacity>
            <TouchableOpacity className="h-[50%] w-[11%] m-2" onPress={() => navigation.navigate('CreatePatient')} accessibilityRole="button" accessibilityLabel="Add patient">
                <Image source={require('../assets/Plus.png')} className="object-contain h-full w-full"/>
            </TouchableOpacity>
        </View>
        </View>
    );
}
