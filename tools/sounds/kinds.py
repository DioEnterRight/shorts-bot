"""Sort a clip into effect, ambience or music from its own labels, tags and length."""
AMBIENT = {"Rain", "Thunderstorm", "Wind", "Ocean", "Waves and surf", "Stream", "Traffic noise and roadway noise",
           "Crowd", "Chatter", "Fire", "Raindrop", "Cricket", "Subway and metro and underground"}
AMBIENT_TAGS = {"ambience", "ambient", "ambiance", "ambiences", "atmosphere", "atmos", "soundscape", "field-recording",
                "roomtone", "crowd", "crowds", "rain", "wind", "weather", "beach", "waves", "traffic", "crickets"}


def kind_of(labels, tags, seconds):
    if "Music" in labels and seconds >= 12:
        return "music"
    if (AMBIENT.intersection(labels) or AMBIENT_TAGS.intersection(t.lower() for t in tags)) and seconds >= 8:
        return "ambience"
    return "sfx"
