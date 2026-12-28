import { useReducer, useCallback, useMemo, useEffect } from 'react';
import { isCommercial } from '../data/commercialAssets';
import { VEHICLES } from '../data/vehicles';

// Stato iniziale del configuratore
const initialState = {
  step: 0,
  maxVisitedStep: 0,
  vehicle: null,
  baseColor: null,
  film: null,
  filmColor: null,
  zones: [],
  zoneSelections: {},
  priceChoices: {},
  tinting: {
    vetri: null,
    fari: null
  },
  booking: {
    date: null,
    time: null
  },
  customerEmail: '',
  gdprConsent: false
};

// Action types
const ACTIONS = {
  SET_VEHICLE: 'SET_VEHICLE',
  SET_BASE_COLOR: 'SET_BASE_COLOR',
  SET_FILM: 'SET_FILM',
  SET_FILM_COLOR: 'SET_FILM_COLOR',
  TOGGLE_ZONE: 'TOGGLE_ZONE',
  SET_ZONE_SELECTION: 'SET_ZONE_SELECTION',
  RESET_ZONE: 'RESET_ZONE',
  SET_PRICE_CHOICE: 'SET_PRICE_CHOICE',
  RESET_CUSTOMIZATION: 'RESET_CUSTOMIZATION',
  SET_TINTING_VETRI: 'SET_TINTING_VETRI',
  SET_TINTING_FARI: 'SET_TINTING_FARI',
  SET_BOOKING_DATE: 'SET_BOOKING_DATE',
  SET_BOOKING_TIME: 'SET_BOOKING_TIME',
  SET_CUSTOMER_EMAIL: 'SET_CUSTOMER_EMAIL',
  SET_GDPR_CONSENT: 'SET_GDPR_CONSENT',
  NEXT_STEP: 'NEXT_STEP',
  PREV_STEP: 'PREV_STEP',
  GO_TO_STEP: 'GO_TO_STEP',
  RESET: 'RESET'
};

// Reducer
function configuratorReducer(state, action) {
  switch (action.type) {
    case ACTIONS.SET_VEHICLE:
      return state.vehicle === action.payload ? state : { ...initialState, vehicle: action.payload, baseColor: isCommercial(action.payload) ? {id:'bianco',label:'Bianco',hex:'#F2F2F1'} : null };
    
    case ACTIONS.SET_BASE_COLOR:
      return { ...state, baseColor: action.payload };
    
    case ACTIONS.SET_FILM:
      // Reset film color when changing film type
      return { ...state, film: action.payload, filmColor: null };
    
    case ACTIONS.SET_FILM_COLOR:
      return { ...state, filmColor: action.payload };
    
    case ACTIONS.TOGGLE_ZONE:
      const zoneId = action.payload;
      const isSelected = state.zones.includes(zoneId);
      return {
        ...state,
        zones: isSelected
          ? state.zones.filter(z => z !== zoneId)
          : [...state.zones, zoneId]
      };

    case ACTIONS.SET_ZONE_SELECTION: {
      const {zoneId,variant}=action.payload;
      const zoneSelections={...state.zoneSelections};
      const priceChoices={...state.priceChoices};
      const previous=zoneSelections[zoneId];
      const bodyZones=['cofano','tetto','specchietti','porte_fiancate','parte_inferiore'];
      const conflicts=zoneId==='full_wrap'?bodyZones:bodyZones.includes(zoneId)?['full_wrap']:[];
      for(const id of conflicts){delete zoneSelections[id];delete priceChoices[id];}
      if(!previous || ['finish','manufacturer','series'].some(k=>previous[k]!==variant[k])) delete priceChoices[zoneId];
      zoneSelections[zoneId]=variant;
      return {...state,zoneSelections,priceChoices,film:variant.finish||state.film,
        zones:[...new Set([...state.zones.filter(z=>!conflicts.includes(z)),zoneId])]};
    }

    case ACTIONS.SET_PRICE_CHOICE:
      return {...state,priceChoices:{...state.priceChoices,[action.payload.service]:action.payload.key}};
    case ACTIONS.RESET_ZONE: {
      const nextSelections = { ...state.zoneSelections };
      delete nextSelections[action.payload];
      const priceChoices={...state.priceChoices};delete priceChoices[action.payload];
      return { ...state, priceChoices, zoneSelections: nextSelections, zones: state.zones.filter((zone) => zone !== action.payload) };
    }

    case ACTIONS.RESET_CUSTOMIZATION:
      return { ...state, zoneSelections: {}, priceChoices: {}, zones: [], film: null, filmColor: null, tinting: { vetri: null, fari: null } };
    
    case ACTIONS.SET_TINTING_VETRI:
      return { ...state, priceChoices:{...state.priceChoices,vetri:''}, tinting: { ...state.tinting, vetri: action.payload } };
    
    case ACTIONS.SET_TINTING_FARI:
      return { ...state, priceChoices:{...state.priceChoices,fari:''}, tinting: { ...state.tinting, fari: action.payload } };
    
    case ACTIONS.SET_BOOKING_DATE:
      return { ...state, booking: { ...state.booking, date: action.payload, time: null } };
    
    case ACTIONS.SET_BOOKING_TIME:
      return { ...state, booking: { ...state.booking, time: action.payload } };
    
    case ACTIONS.SET_CUSTOMER_EMAIL:
      return { ...state, customerEmail: action.payload };
    
    case ACTIONS.SET_GDPR_CONSENT:
      return { ...state, gdprConsent: action.payload };
    
    case ACTIONS.NEXT_STEP:
      const nextStep = Math.min(state.step + 1, 5);
      return {
        ...state,
        step: nextStep,
        maxVisitedStep: Math.max(state.maxVisitedStep, nextStep)
      };
    
    case ACTIONS.PREV_STEP:
      return { ...state, step: Math.max(state.step - 1, 0) };
    
    case ACTIONS.GO_TO_STEP:
      // Can only go to visited steps
      if (action.payload <= state.maxVisitedStep) {
        return { ...state, step: action.payload };
      }
      return state;
    
    case ACTIONS.RESET:
      return initialState;
    
    default:
      return state;
  }
}

// Hook principale
export function useConfigurator(scope = 'professional') {
  const storageKey = 'beside:wrap-draft:v1:' + scope;
  const [state, dispatch] = useReducer(configuratorReducer, initialState, (defaults) => {
    try {
      const draft = JSON.parse(sessionStorage.getItem(storageKey) || 'null');
      if (!draft || !VEHICLES[draft.vehicle] || draft.vehicle==='van' || !Number.isInteger(draft.step) || draft.step < 0 || draft.step > 5) return defaults;
      return { ...defaults, ...draft, customerEmail: '', gdprConsent: false };
    } catch { return defaults; }
  });
  useEffect(() => {
    try {
      const { customerEmail, gdprConsent, ...draft } = state;
      sessionStorage.setItem(storageKey, JSON.stringify(draft));
    } catch { /* Storage may be unavailable in private browsing. */ }
  }, [state, storageKey]);

  // Actions
  const setVehicle = useCallback((vehicleId) => {
    dispatch({ type: ACTIONS.SET_VEHICLE, payload: vehicleId });
  }, []);

  const setPriceChoice = useCallback((service,key)=>dispatch({type:ACTIONS.SET_PRICE_CHOICE,payload:{service,key}}),[]);
  const setBaseColor = useCallback((color) => {
    dispatch({ type: ACTIONS.SET_BASE_COLOR, payload: color });
  }, []);

  const setFilm = useCallback((filmId) => {
    dispatch({ type: ACTIONS.SET_FILM, payload: filmId });
  }, []);

  const setFilmColor = useCallback((color) => {
    dispatch({ type: ACTIONS.SET_FILM_COLOR, payload: color });
  }, []);

  const toggleZone = useCallback((zoneId) => {
    dispatch({ type: ACTIONS.TOGGLE_ZONE, payload: zoneId });
  }, []);

  const setZoneSelection = useCallback((zoneId, variant) => {
    dispatch({ type: ACTIONS.SET_ZONE_SELECTION, payload: { zoneId, variant } });
  }, []);

  const resetZone = useCallback((zoneId) => {
    dispatch({ type: ACTIONS.RESET_ZONE, payload: zoneId });
  }, []);

  const resetCustomization = useCallback(() => {
    dispatch({ type: ACTIONS.RESET_CUSTOMIZATION });
  }, []);

  const setTintingVetri = useCallback((option) => {
    dispatch({ type: ACTIONS.SET_TINTING_VETRI, payload: option });
  }, []);

  const setTintingFari = useCallback((option) => {
    dispatch({ type: ACTIONS.SET_TINTING_FARI, payload: option });
  }, []);

  const setBookingDate = useCallback((date) => {
    dispatch({ type: ACTIONS.SET_BOOKING_DATE, payload: date });
  }, []);

  const setBookingTime = useCallback((time) => {
    dispatch({ type: ACTIONS.SET_BOOKING_TIME, payload: time });
  }, []);

  const setCustomerEmail = useCallback((email) => {
    dispatch({ type: ACTIONS.SET_CUSTOMER_EMAIL, payload: email });
  }, []);

  const setGdprConsent = useCallback((consent) => {
    dispatch({ type: ACTIONS.SET_GDPR_CONSENT, payload: consent });
  }, []);

  const nextStep = useCallback(() => {
    dispatch({ type: ACTIONS.NEXT_STEP });
  }, []);

  const prevStep = useCallback(() => {
    dispatch({ type: ACTIONS.PREV_STEP });
  }, []);

  const goToStep = useCallback((step) => {
    dispatch({ type: ACTIONS.GO_TO_STEP, payload: step });
  }, []);

  const reset = useCallback(() => {
    dispatch({ type: ACTIONS.RESET });
  }, []);

  // Can proceed validation per step
  const canProceed = useMemo(() => ({
    0: Boolean(VEHICLES[state.vehicle]) && state.vehicle !== 'van',
    1: state.baseColor !== null,
    2: Object.keys(state.zoneSelections).length > 0 || Boolean(state.tinting?.vetri || state.tinting?.fari),
    3: true, // Extra opzionale
    4: state.booking.date !== null && state.booking.time !== null,
    5: state.gdprConsent
  }), [state]);

  return {
    state,
    canProceed,
    actions: {
      setVehicle,
      setBaseColor,
      setPriceChoice,
      setFilm,
      setFilmColor,
      toggleZone,
      setZoneSelection,
      resetZone,
      resetCustomization,
      setTintingVetri,
      setTintingFari,
      setBookingDate,
      setBookingTime,
      setCustomerEmail,
      setGdprConsent,
      nextStep,
      prevStep,
      goToStep,
      reset
    }
  };
}

