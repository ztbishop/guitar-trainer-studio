# MIDI Modes

## Single-channel
Use this mode when the input device sends note data on one channel.
The UI lets the player listen to Any channel or lock input to channels 1-16.
Use Poly for a converter with shared note channels. See [MIDI inputs and setup](MIDI-INPUTS.md).

## Hexaphonic (6 channels)
Use this mode when the input device maps one guitar string per MIDI channel.
Base string channel is the lowest string. The channels increase toward the highest string unless Reverse channel order is enabled. For a TriplePlay with high E on channel 1, use reverse order and base 6. Check low E through high E against channels 6, 5, 4, 3, 2, 1.

Both modes grade pitch. The display can use Hex string information or estimate a possible Poly fret when the position is unambiguous.
