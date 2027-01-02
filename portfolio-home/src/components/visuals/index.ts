import type { ComponentType } from 'react'
import type { ProjectId } from '../../data/projects'
import EkatraVisual from './EkatraVisual'
import AnkVisual from './AnkVisual'
import NirnayVisual from './NirnayVisual'
import GadVisual from './GadVisual'
import ShodhVisual from './ShodhVisual'
import SetuVisual from './SetuVisual'
import RailVisual from './RailVisual'
import KavachVisual from './KavachVisual'
import SwarVisual from './SwarVisual'
import RakshakVisual from './RakshakVisual'
import BachatVisual from './BachatVisual'
import DishaVisual from './DishaVisual'

export const VISUALS: Record<ProjectId, ComponentType<{ active: boolean }>> = {
  ekatra: EkatraVisual,
  ank: AnkVisual,
  nirnay: NirnayVisual,
  gad: GadVisual,
  shodh: ShodhVisual,
  setu: SetuVisual,
  rail: RailVisual,
  kavach: KavachVisual,
  swar: SwarVisual,
  rakshak: RakshakVisual,
  bachat: BachatVisual,
  disha: DishaVisual,
}
