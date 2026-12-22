import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  APILoadingStatus,
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  BookmarkPlus,
  ExternalLink,
  Layers,
  Loader2,
  MapPinPlus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import type { DisasterRecord, OverviewStats, ReliefCampRecord } from '../types.ts';
import type { SavedLocationCategory } from '../lib/firebase.ts';
import { HAZARD_COLORS } from './indiaGeo.ts';
import { useAutocompleteSuggestions } from './useAutocompleteSuggestions.ts';

export interface SelectedRealLocation {
  placeId: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
  types: string[];
  viewport?: google.maps.LatLngBoundsLiteral | null;
}

export interface IncidentLocationPrefill {
  title?: string;
  district?: string;
  lat?: number;
  lon?: number;
  summary?: string;
}

interface GoogleMapViewProps {
  disasters: DisasterRecord[];
  camps: ReliefCampRecord[];
  overview: OverviewStats | null;
  selectedDisasterId: number | null;
  onSelectDisaster: (id: number | null) => void;
  userLocation?: { lat: number; lon: number; accuracy?: number } | null;
  publicView?: boolean;
  onLogIncidentAtLocation?: (prefill: IncidentLocationPrefill) => void;
  onSaveRealLocation?: (loc: {
    placeId: string;
    label: string;
    category: SavedLocationCategory;
    notes: string;
  }) => Promise<void> | void;
  isSignedIn?: boolean;
}

const HAZARD_FILTERS = ['All', 'Flood', 'Cyclone', 'Landslide', 'Earthquake', 'Heatwave', 'Drought'] as const;
const MAP_TYPES = [
  { id: 'roadmap', label: 'Roadmap' },
  { id: 'terrain', label: 'Terrain' },
  { id: 'hybrid', label: 'Satellite' },
] as const;

const INDIA_CENTER = { lat: 22.5, lng: 80.5 };

function inferCategory(types: string[]): SavedLocationCategory {
  if (types.some((t) => /hospital|health|doctor|clinic/i.test(t))) return 'Hospital';
  if (types.some((t) => /school|stadium|community|shelter/i.test(t))) return 'Relief Shelter';
  if (types.some((t) => /storage|warehouse|depot/i.test(t))) return 'Depot';
  return 'Staging Base';
}

function DisasterAdvancedMarker({
  disaster,
  isSelected,
  onSelect,
  onOpenInspector,
}: {
  disaster: DisasterRecord;
  isSelected: boolean;
  onSelect: (id: number | null) => void;
  onOpenInspector: (id: number) => void;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const color = HAZARD_COLORS[disaster.disaster_type] || '#F59E0B';
  const scale =
    isSelected
      ? 1.3
      : disaster.severity === 'Critical'
        ? 1.15
        : disaster.severity === 'High'
          ? 1.0
          : 0.88;

  const glyphText = disaster.disaster_type.slice(0, 2).toUpperCase();
  const isCritical = disaster.severity === 'Critical' && disaster.status !== 'Resolved';

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: disaster.lat, lng: disaster.lon }}
        title={`${disaster.title} (${disaster.severity} · ${disaster.casualties} dead)`}
        onClick={() => onSelect(disaster.disaster_id)}
      >
        <div className={isCritical ? 'marker-pulse-critical' : 'relative inline-flex items-center justify-center'}>
          <Pin
            background={isCritical ? '#FF2D2D' : color}
            borderColor={isSelected ? '#FFFFFF' : '#000000'}
            glyphColor="#000000"
            glyphText={glyphText}
            scale={scale}
          />
        </div>
      </AdvancedMarker>
      {isSelected && marker && (
        <InfoWindow
          anchor={marker}
          maxWidth={270}
          onCloseClick={() => onSelect(null)}
        >
          <div className="min-w-[215px] p-1 text-slate-900">
            <div className="text-sm font-semibold leading-snug">{disaster.title}</div>
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-600">
              <span>{disaster.disaster_type}</span>
              <span aria-hidden="true">·</span>
              <span className={`font-semibold ${isCritical ? 'text-red-600' : 'text-slate-800'}`}>
                {disaster.severity}
              </span>
              <span aria-hidden="true">·</span>
              <span>{disaster.status}</span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2 border-t border-slate-200 pt-2 text-xs tabular-nums">
              <div>
                <div className="text-slate-500">Deaths</div>
                <div className="font-semibold text-red-600">
                  {(disaster.casualties || 0).toLocaleString('en-IN')}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Affected</div>
                <div className="font-medium text-slate-900">
                  {disaster.affected_count.toLocaleString('en-IN')}
                </div>
              </div>
              <div>
                <div className="text-slate-500">District</div>
                <div className="truncate font-medium text-slate-900">{disaster.district}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenInspector(disaster.disaster_id)}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 bg-black px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-neutral-800"
            >
              <ExternalLink className="h-3 w-3" />
              Open Incident Details
            </button>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function CampAdvancedMarker({ camp }: { camp: ReliefCampRecord }) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [open, setOpen] = useState(false);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: camp.lat, lng: camp.lon }}
        title={`Relief Camp: ${camp.name}`}
        onClick={() => setOpen((v) => !v)}
      >
        <Pin
          background="#22C55E"
          borderColor="#0B111A"
          glyphColor="#052E16"
          glyphText="RC"
          scale={0.78}
        />
      </AdvancedMarker>
      {open && marker && (
        <InfoWindow anchor={marker} maxWidth={230} onCloseClick={() => setOpen(false)}>
          <div className="p-1 text-slate-900">
            <div className="text-xs font-semibold text-emerald-700">Relief Camp</div>
            <div className="mt-0.5 text-sm font-semibold leading-snug">{camp.name}</div>
            <div className="mt-1 text-xs text-slate-600 tabular-nums">
              {camp.current_occupancy.toLocaleString('en-IN')} / {camp.capacity.toLocaleString('en-IN')} sheltered
            </div>
            <div className="mt-1 text-xs text-slate-500">
              {camp.coordinator_name} · {camp.contact_phone}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function SearchedPlaceMarker({
  place,
  onClose,
  onLogIncident,
  onSaveLocation,
  isSignedIn,
}: {
  place: SelectedRealLocation;
  onClose: () => void;
  onLogIncident?: (prefill: IncidentLocationPrefill) => void;
  onSaveLocation?: (loc: {
    placeId: string;
    label: string;
    category: SavedLocationCategory;
    notes: string;
  }) => Promise<void> | void;
  isSignedIn?: boolean;
}) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [saving, setSaving] = useState(false);
  const category = inferCategory(place.types);

  const handleSave = async () => {
    if (!onSaveLocation) return;
    setSaving(true);
    try {
      await onSaveLocation({
        placeId: place.placeId,
        label: place.name,
        category,
        notes: place.address.slice(0, 220),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: place.lat, lng: place.lon }}
        title={place.name}
      >
        <Pin
          background="#38BDF8"
          borderColor="#FFFFFF"
          glyphColor="#082F49"
          glyphText="★"
          scale={1.25}
        />
      </AdvancedMarker>
      {marker && (
        <InfoWindow anchor={marker} maxWidth={280} onCloseClick={onClose}>
          <div className="min-w-[220px] p-1 text-slate-900">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-sky-700">
              Google Maps Location · {category}
            </div>
            <div className="mt-0.5 text-sm font-semibold leading-snug">{place.name}</div>
            {place.address && (
              <div className="mt-1 text-xs leading-snug text-slate-600">{place.address}</div>
            )}
            <div className="mt-1.5 font-mono text-[11px] text-slate-500 tabular-nums">
              {place.lat.toFixed(4)}°N, {place.lon.toFixed(4)}°E
            </div>
            <div className="mt-2.5 flex flex-col gap-1.5">
              {onLogIncident && (
                <button
                  type="button"
                  onClick={() =>
                    onLogIncident({
                      title: `${place.name} Response`,
                      district: place.name,
                      lat: Number(place.lat.toFixed(4)),
                      lon: Number(place.lon.toFixed(4)),
                      summary: `Field location referenced via Google Maps: ${place.address || place.name}`,
                    })
                  }
                  className="flex w-full items-center justify-center gap-1.5 bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-400"
                >
                  <MapPinPlus className="h-3.5 w-3.5" />
                  Log Incident Here
                </button>
              )}
              {onSaveLocation && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSave()}
                  className="flex w-full items-center justify-center gap-1.5 border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-100 disabled:opacity-60"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" />
                  {saving
                    ? 'Saving…'
                    : isSignedIn
                      ? 'Save Place to Cloud'
                      : 'Sign In & Save Place'}
                </button>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

function MapCameraController({
  target,
  resetSignal,
}: {
  target: SelectedRealLocation | null;
  resetSignal: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (!map || !target) return;
    if (target.viewport) {
      map.fitBounds(target.viewport, 48);
    } else {
      map.panTo({ lat: target.lat, lng: target.lon });
      map.setZoom(12);
    }
  }, [map, target]);

  useEffect(() => {
    if (!map || resetSignal === 0) return;
    map.panTo(INDIA_CENTER);
    map.setZoom(5);
  }, [map, resetSignal]);

  return null;
}

function RealLocationSearch({
  onSelectLocation,
  onClearLocation,
  hasSelected,
}: {
  onSelectLocation: (loc: SelectedRealLocation) => void;
  onClearLocation: () => void;
  hasSelected: boolean;
}) {
  const placesLib = useMapsLibrary('places');
  const [queryText, setQueryText] = useState('');
  const [open, setOpen] = useState(false);
  const [fetchingDetails, setFetchingDetails] = useState(false);
  const { suggestions, isLoading, error, retry, resetSession } =
    useAutocompleteSuggestions(queryText, ['in']);

  const handleSelectSuggestion = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      if (!placesLib || !suggestion.placePrediction) return;
      const place = suggestion.placePrediction.toPlace();
      setFetchingDetails(true);
      try {
        await place.fetchFields({
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'viewport', 'types'],
        });
        const loc = place.location;
        if (!loc) return;
        const lat = typeof loc.lat === 'function' ? loc.lat() : Number(loc.lat);
        const lon = typeof loc.lng === 'function' ? loc.lng() : Number(loc.lng);
        const vp = place.viewport
          ? {
              north: place.viewport.getNorthEast().lat(),
              east: place.viewport.getNorthEast().lng(),
              south: place.viewport.getSouthWest().lat(),
              west: place.viewport.getSouthWest().lng(),
            }
          : null;
        const displayName = place.displayName || suggestion.placePrediction.text.text;
        onSelectLocation({
          placeId: place.id || suggestion.placePrediction.placeId || displayName,
          name: displayName,
          address: place.formattedAddress || '',
          lat,
          lon,
          types: place.types || [],
          viewport: vp,
        });
        setQueryText(displayName);
        setOpen(false);
        resetSession();
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/429|quota|RESOURCE_EXHAUSTED|OVER_QUERY_LIMIT/i.test(msg)) {
          window.dispatchEvent(new Event('gmp-quota-exceeded'));
        }
        console.error('Place detail fetch halted:', err);
      } finally {
        setFetchingDetails(false);
      }
    },
    [placesLib, onSelectLocation, resetSession]
  );

  return (
    <div className="pointer-events-auto relative mt-2.5 w-full">
      <div className="flex items-center border border-slate-700/90 bg-[#0B111A] px-2.5 py-1.5 focus-within:border-amber-500">
        <Search className="mr-2 h-3.5 w-3.5 shrink-0 text-slate-400" />
        <input
          type="text"
          value={queryText}
          onChange={(e) => {
            setQueryText(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          placeholder="Search real Indian city, hospital, shelter…"
          aria-label="Search real Indian location via Google Places"
          className="w-full bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none"
        />
        {(isLoading || fetchingDetails) && (
          <Loader2 className="ml-1.5 h-3.5 w-3.5 shrink-0 animate-spin text-amber-400" />
        )}
        {(queryText || hasSelected) && (
          <button
            type="button"
            onClick={() => {
              setQueryText('');
              setOpen(false);
              resetSession();
              onClearLocation();
            }}
            className="ml-1.5 p-0.5 text-slate-400 hover:text-white"
            aria-label="Clear location search"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {open && error && (
        <div
          role="alert"
          className="mt-1 flex items-center justify-between border border-red-500/40 bg-[#131C2A] px-3 py-2 text-[11px] text-red-200"
        >
          <span>Location search unavailable.</span>
          <button
            type="button"
            onClick={retry}
            className="font-semibold text-amber-400 hover:underline"
          >
            Retry
          </button>
        </div>
      )}

      {open && suggestions.length > 0 && (
        <ul className="absolute left-0 right-0 top-full z-30 mt-1 max-h-56 overflow-y-auto border border-slate-700 bg-[#131C2A] shadow-2xl">
          {suggestions.map((s) => {
            const pred = s.placePrediction;
            if (!pred) return null;
            return (
              <li key={pred.placeId || pred.text.text}>
                <button
                  type="button"
                  onClick={() => void handleSelectSuggestion(s)}
                  className="flex w-full items-start gap-2 border-b border-slate-800/80 px-3 py-2 text-left text-xs text-slate-200 transition-colors last:border-b-0 hover:bg-slate-800 hover:text-white"
                >
                  <Search className="mt-0.5 h-3 w-3 shrink-0 text-sky-400" />
                  <span className="leading-snug">{pred.text.text}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function MapStatusOverlay() {
  const status = useApiLoadingStatus();
  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#0B111A]/95 p-6 text-center">
        <div className="max-w-md border border-slate-700/70 bg-[#131C2A] p-6">
          <h2 className="font-display text-lg font-semibold text-white">
            Google Maps Unavailable
          </h2>
          <p className="mt-2 text-sm text-slate-400">
            Unable to load Google Maps tiles right now. Check your network connection or API key
            settings, or switch back to the 3D Terrain view.
          </p>
        </div>
      </div>
    );
  }
  return null;
}

export default function GoogleMapView({
  disasters,
  camps,
  overview,
  selectedDisasterId,
  onSelectDisaster,
  userLocation = null,
  publicView = true,
  onLogIncidentAtLocation,
  onSaveRealLocation,
  isSignedIn,
}: GoogleMapViewProps) {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() || '';
  const [hazardFilter, setHazardFilter] = useState<string>('All');
  const [mapTypeId, setMapTypeId] = useState<'roadmap' | 'terrain' | 'hybrid'>('terrain');
  const [showCamps, setShowCamps] = useState(true);
  const [activePinId, setActivePinId] = useState<number | null>(selectedDisasterId);
  const [selectedPlace, setSelectedPlace] = useState<SelectedRealLocation | null>(null);
  const [resetSignal, setResetSignal] = useState(0);

  const filteredDisasters = useMemo(() => {
    if (hazardFilter === 'All') return disasters;
    return disasters.filter((d) => d.disaster_type === hazardFilter);
  }, [disasters, hazardFilter]);

  const totalCasualties = useMemo(
    () => disasters.reduce((sum, d) => sum + (d.casualties || 0), 0),
    [disasters]
  );

  const handleOpenInspector = useCallback(
    (id: number) => {
      onSelectDisaster(id);
    },
    [onSelectDisaster]
  );

  if (!apiKey) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#0B111A] p-6 text-center">
        <div className="max-w-md border border-slate-700/70 bg-[#131C2A] p-6">
          <h2 className="font-display text-lg font-semibold text-white">Google Maps Key Missing</h2>
          <p className="mt-2 text-sm text-slate-400">
            Configure <code className="font-mono text-amber-400">VITE_GOOGLE_MAPS_API_KEY</code> in
            your environment secrets to display the live Google Map.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0B111A]">
      <APIProvider
        apiKey={apiKey}
        libraries={['marker', 'places']}
        language="en"
        region="IN"
      >
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={INDIA_CENTER}
          defaultZoom={5}
          mapTypeId={mapTypeId}
          gestureHandling="greedy"
          disableDefaultUI={false}
          streetViewControl={false}
          fullscreenControl={false}
          mapTypeControl={false}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          <MapCameraController target={selectedPlace} resetSignal={resetSignal} />
          {filteredDisasters.map((d) => (
            <DisasterAdvancedMarker
              key={d.disaster_id}
              disaster={d}
              isSelected={activePinId === d.disaster_id}
              onSelect={setActivePinId}
              onOpenInspector={handleOpenInspector}
            />
          ))}
          {showCamps &&
            camps.map((c) => <CampAdvancedMarker key={c.camp_id} camp={c} />)}
          {userLocation && (
            <AdvancedMarker
              position={{ lat: userLocation.lat, lng: userLocation.lon }}
              title="Your Live GPS Location"
            >
              <div className="user-gps-pulse relative flex h-4 w-4 items-center justify-center rounded-full border-2 border-white bg-[#10B981]" />
            </AdvancedMarker>
          )}
          {selectedPlace && (
            <SearchedPlaceMarker
              place={selectedPlace}
              onClose={() => setSelectedPlace(null)}
              onLogIncident={onLogIncidentAtLocation}
              onSaveLocation={onSaveRealLocation}
              isSignedIn={isSignedIn}
            />
          )}
        </GoogleMap>
        <MapStatusOverlay />

        {/* Top-Left Summary Header + Real Places API (New) Search */}
        <div className="pointer-events-none absolute top-4 left-4 z-20 w-[min(360px,calc(100vw-160px))] border border-[#1F1F1F] bg-[#000000]/95 px-4 py-2.5 sm:left-6">
          <h1 className="font-display text-base font-semibold tracking-tight text-white">
            Google Maps Live View
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-mono text-xs text-[#A1A1AA] tabular-nums">
            <span>
              <strong className="text-white">{overview?.active_incidents ?? 0}</strong> active
            </span>
            <span aria-hidden="true" className="text-[#262626]">·</span>
            <span>
              <strong className="text-[#FF2D2D]">{totalCasualties.toLocaleString('en-IN')}</strong> dead
            </span>
            <span aria-hidden="true" className="text-[#262626]">·</span>
            <span>{showCamps ? camps.length : 0} camps</span>
          </div>
          <RealLocationSearch
            onSelectLocation={(loc) => {
              setActivePinId(null);
              setSelectedPlace(loc);
            }}
            onClearLocation={() => setSelectedPlace(null)}
            hasSelected={Boolean(selectedPlace)}
          />
        </div>
      </APIProvider>

      {/* Bottom Compact Control Dock */}
      <div
        className={`pointer-events-none fixed left-1/2 z-20 flex w-[min(940px,94vw)] -translate-x-1/2 flex-col items-center ${
          publicView ? 'bottom-[88px] sm:bottom-[92px]' : 'bottom-4'
        }`}
      >
        <div className="pointer-events-auto flex w-full flex-col gap-2 border border-[#1F1F1F] bg-[#0A0A0A] px-4 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Filter hazards">
              {HAZARD_FILTERS.map((type) => {
                const active = hazardFilter === type;
                const swatch = type === 'All' ? '#F59E0B' : HAZARD_COLORS[type];
                return (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setHazardFilter(type)}
                    className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-slate-800 text-white ring-1 ring-amber-500/70'
                        : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                    }`}
                  >
                    <span
                      className="inline-block h-2 w-2 rounded-xs shrink-0"
                      style={{ backgroundColor: swatch }}
                      aria-hidden="true"
                    />
                    {type}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <div className="flex items-center gap-0.5 bg-slate-900/90 p-0.5" role="group" aria-label="Map layer">
                {MAP_TYPES.map((mt) => (
                  <button
                    key={mt.id}
                    type="button"
                    onClick={() => setMapTypeId(mt.id)}
                    className={`px-2 py-1 font-medium transition-colors whitespace-nowrap shrink-0 ${
                      mapTypeId === mt.id
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {mt.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setShowCamps((v) => !v)}
                className={`flex items-center gap-1 px-2 py-1 font-medium transition-colors whitespace-nowrap shrink-0 ${
                  showCamps ? 'text-emerald-300' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Camps
              </button>
              <button
                type="button"
                onClick={() => {
                  setHazardFilter('All');
                  setActivePinId(null);
                  setSelectedPlace(null);
                  setResetSignal((s) => s + 1);
                }}
                className="flex items-center gap-1 px-2 py-1 font-medium text-slate-400 transition-colors hover:text-white whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Recenter
              </button>
            </div>
          </div>
          <div className="border-t border-slate-800/90 pt-1.5 text-[11px] text-slate-400">
            Informational planning view only — for life-safety emergencies in India, call <strong className="text-slate-200">112</strong> or follow official NDMA/SDMA directives.
          </div>
        </div>
      </div>
    </div>
  );
}
