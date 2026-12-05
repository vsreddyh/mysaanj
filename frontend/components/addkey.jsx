import { View, Text, TextInput, TouchableOpacity, ToastAndroid } from 'react-native';
import { useState } from 'react';
import { api } from '../api/client';
export default function Addkey({ setaddkey }) {
    const [key, setkey] = useState('');
    const [de,setde]=useState(false)
    async function addkey() {
        setde(false);
        try {
            const response = await api.post(
                '/en/addkey',
                { key: key }
            );
            if (response.data === 'success') {
                setaddkey(false);
            }
            if (response.data === 'fail') {
                setde(true);
            }
        } catch (error) {
            console.log(error);
            ToastAndroid.show('Could not add key. Try again.', ToastAndroid.SHORT);
        }
    }
    return (
        // Opacity lives on the backdrop sibling only: putting it on the
        // positioning parent would bleed through into the dialog itself.
        <View className='flex items-center justify-center z-2 absolute w-full h-full'>
            <View className='absolute w-full h-full bg-blue-600 opacity-80' />
            <View className='bg-white h-fit w-56 '>
                <View className='flex items-center'>
                    <Text className='text-base'>Add Old Age Home Key</Text>
                </View>
                {de && (
                    <View className="flex items-center">
                        <Text className="text-red-600">Invalid Key</Text>
                    </View>
                )}
                <TextInput
                    className='border border-black pl-1 rounded-lg mx- mb-2'
                    value={key}
                    placeholder='Enter key'
                    onChangeText={(text) => {
                        setkey(text);
                        setde(false);
                    }}
                />
                <View className='flex-row'>
                    <TouchableOpacity
                        className='w-1/2 bg-red-500 flex items-center justify-center'
                        onPress={() => setaddkey(false)}
                    >
                        <Text>Cancel</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        className='w-1/2 flex items-center justify-center'
                        onPress={addkey}
                    >
                        <Text>Submit</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </View>
    );
}
