'use client';
import {useEffect,useState} from 'react';
import {catalog,extras} from './catalog';
import {defaultCategories} from './categories';
let pending;function loadStore(){if(!pending)pending=fetch('/api/store',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Catalogue unavailable');return r.json()}).finally(()=>{pending=null});return pending;}
export function useStore(){const [data,setData]=useState({catalog,extras,categories:defaultCategories,loading:true});useEffect(()=>{let alive=true;loadStore().then(d=>{if(alive)setData({...d,loading:false})}).catch(()=>{if(alive)setData(d=>({...d,loading:false,error:true}))});return()=>{alive=false}},[]);return data}
