import { resolve } from 'node:path';
import { tips as tipRules, accounting, monkeyStats, rent as rentRules, achievements, safe, research, hr, marketing, codebreaking, records, library, departmentRules, desk, furnitureKinds, type RoomKind, hatColors, hats, maxMonkeyNameLength, maxPinnedLines, opening as openingRules, startingLetters, theme } from '../game/config';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { isForeign, textToWords, type Genre, type PlayData } from '../game/plays';
import {
  applyOfflineProgress,
  dyeHat,
  hatCost,
  placeStoredFurniture,
  wearHat,
  buyFurniture,
  allowedIn,
  readFengShuiBook,
  readManagerBook,
  officelessDepartments,
  startResearch,
  publishFolio,
  buyLevel,
  buySeniority,
  statsUsed,
  statName,
  branchManager,
  branchPromoteBlocker,
  promoteToBranchManager,
  levelCap,
  raiseOpen,
  isTypist,
  jobTitle,
  addResearcher,
  answerFanLetter,
  isStaff,
  staffManager,
  toggleQueued,
  queueBlocker,
  researchBlocker,
  projectOf,
  canBuildLab,
  canBuildHR,
  canBuildMarketing,
  canRemoveFurniture,
  storeFurniture,
  sellFurniture,
  sellValue,
  sellHat,
  fireBlocker,
  fireMonkey,
  hrAtWork,
  isTemp,
  cellAt,
  pieceSize,
  furnitureSpot,
  furnitureCost,
  dyeCost,
  moveFurniture,
  swapFurniture,
  rotateFurniture,
  buyRoom,
  expandRoom,
  roomFull,
  roomMaxSize,
  sellSquare,
  takeApplicant,
  sellRoom,
  hireTemp,
  tempPrice,
  roomHireCost,
  sellRoomBlocker,
  roomRefund,
  sellSquareBlocker,
  squareRefund,
  roomlessDepartments,
  roomCost,
  squareCost,
  canSeatMonkey,
  buyFasterTyping,
  buyTypewriter,
  skillCap,
  payShare,
  buyLetter,
  availablePlays,
  currentWork,
  nextOwnedScene,
  nextPin,
  buySection,
  unpinPlayerLines,
  getPlay,
  sceneOf,
  starterPlays,
  starterGenre,
  departmentChoices,
  canAffordLetter,
  moveMonkeyTo,
  demotePosts,
  posts,
  monkeyGenre,
  promoteMonkey,
  promoteBlocker,
  postOf,
  hireFor,
  type Post,
  assignMonkey,
  departmentsWithRoom,
  departmentTypists,
  departmentGenres,
  departmentSlots,
  upgradeManager,
  openDepartment,
  buyTraining,
  canTrain,
  comboStart,
  monkeyName,
  renameMonkey,
  slotsWanted,
  chooseStarterPlay,
  chooseFirstLetter,
  bankLetter,
  poke,
  playerPress,
  playerTyping,
  hireApplicant,
  reachableLines,
  setSlotWord,
  setPlays,
  setWordList,
  setLineWidth,
  flipCoin,
  moveHat,
  hatKey,
  storedFitting,
  switchShift,
  signAll,
  lightsOff,
  managerOf,
  canSwapManager,
  swapManager,
  payRent,
  signCheck,
  unpaid,
  tick,
  togglePin,
  moveRoomBy,
  newRoomCells,
  roomFitsAt,
  suggestRoomSpot,
  findSafe,
  canBuildCodebreaking,
  canBuildRecords,
  canBuildAccounting,
  canBuildAnnex,
  tempBlocker,
  buyAnnexDesk,
  annexDeskBlocker,
  canBuildLibrary,
  libraryGalleries,
  galleryCost,
  libraryFull,
  buyGallery,
  setCodebreakFocus,
  toggleCodebreakQueued,
  codebreakQueueSize,
  buyForeignLetter,
  bankForeignLetter,
  foreignLanguages,
  foreignLetterCost,
  switchClassical,
  setGoal,
  goalBlocker,
  latinUnlocked,
  noteRevealed,
  labRoom,
} from '../game/logic';
import { deserialize, SAVE_VERSION, save, saveVersions } from '../game/save';
import { GAME_VERSION } from '../version';
import { createInitialState, type Door, type GameState, type Room, type Side } from '../game/state';
import { formatNumber, setScientific, formatPrice } from '../format';
import { fileStorage } from './fileStorage';
import { copyProfile, deleteProfile, maxProfileName, profileInfo, profilePath, profileSlots, readProfiles, renameProfile, writeProfiles, type ProfileInfo } from './profiles';
import {
  renderLetterPicker,
  unownedLetters,
  departmentName,
  departmentPrompt,
  upgradeColumns,
  upgradeCells,
  type UpgradeAct,
  type UpgradeKind,
  renderKeysMenu,
  keyNoteText,
  renderScreen,
  renderIntro,
  introTyped,
  renderHomeKeys,
  homeView,
  homeViews,
  lineRoom,
  renderScript,
  renderContents,
  openStores,
  storeChoices,
  renderShop,
  storePageSize,
  type Store,
  type ScriptSpot,
  homeChosen,
  promptChoices,
  homeMonkeys,
  maxMonkeyLines,
  trainees,
  renderDevMenu,
  contentsPageSize,
  latelyShown,
  renderSlotsMenu,
  scriptPageSize,
  renderOptions,
  renderProfiles,
  renderCoinFlip,
  renderTelegrams,
  tabPlays,
  textsTabs,
  type TextsTab,
  focusName,
  focusChoices,
  pickerLetters,
  dyeColorPrompt,
  dyePick,
  hatPick,
  inspectItem,
  pageTabsRow,
  pageNames,
  scriptKeys,
  shopKeys,
  pagesFor,
  revealKeys,
  pageTabs,
  type Page,
  type Tab,
  viewName,
} from './screen';
import { bookRows, renderBook, renderLibrary } from './library';
import { askBackground, flipChanceText, bold, dim, fillUnderList, forLightBackground, inverseSpan, lightShade, screenTop, showCursors, spreadHeight, terminalBackground, terminalFrame, wrapAnsi } from './style';
import { fitPage, fitRows } from './fit';
import { createKeyStream } from './keys';
import { labelPress, mouseOff, mouseOn, mousePress, parseMouse, targetAt, type MouseEvent } from './mouse';
import { devTools } from '../game/dev';
import { setLexicon } from '../game/grammar';
import { renderTip, columnBox, hirePosts, keyBox, promptBox, menuBox, overlay, postName, renderCandidates, renderTemps, confirmBox, renderApplicants, renderNewspaper, renderNote, renderLetter, renderNightReport, newspaperTyped, renderManuscript, manuscriptTyped, renderPostPopup } from './hiring';
import { hatChoices, inventoryRows, itemName, renderHatPicker, renderInventory, renderMonkeyPicker, type Holder, type Item } from './inventory';
import { renderLightsOff } from './office';
import { renderRoster, shiftName, rosterActionsFor, rosterKeys, rosterOrder, rosterPageRows } from './roster';
import { achievementPageRows, dictionaryColumns, dictionaryPageRows, dictionaryRowFor, dictionaryWords, renderAchievements, renderDictionary, renderStats } from './stats';
import { legendSize, renderFurniturePicker, sideName, furnitureName, inspectSquare, libraryBooks, renderFengShuiBook, renderManagerBook, renderOffice, renderOfficeHelp, roomName, type Cell } from './office';
import { cycleDoor, cycleWindow, doorBetween, loungeOf, officeBounds, placeDoor, roomAt, servedBy, takeDoor, toggleHall, touchingRooms } from '../game/layout';
import { advanceBranches, branchTexts, openBranch, openBranchBlocker, runBranchManager, switchBranch } from '../game/branches';
import { creditsFor, holding, sellToBank } from '../game/bank';
import { companyRows, heirChoices, heirTitle, renderCompany, sellShare, type CompanyAct } from './company';

let lightTerminal = false; // the terminal said its background is light

const FRAME_MS = 250;
const AUTOSAVE_MS = 10_000;

setWordList(loadWordList());
setLexicon(readFileSync(fileURLToPath(new URL('../../data/lexicon.txt', import.meta.url)), 'utf8').split(/\r?\n/));
setPlays(loadPlays());

// Save profiles: the usual save is profile 1; save-2.json and save-3.json sit beside it.
const basePath = resolve(process.env.IDLE_SAVE ?? 'save.json');
const profiles = readProfiles(basePath);
let savePath = profilePath(basePath, profiles.active);
let storage = fileStorage(savePath);
let state: GameState = createInitialState();
let achievementsSeen = 0; // achievements unlocked by now; newer ones get a message
let freeLettersSeen = 0; // free letters already shown in the picker; only more than this pops it up

/** Monkey lines run to the screen's edge, then start over. Returns the screen's width. */
function fitLines(): number {
  const columns = process.stdout.columns || 80;
  if (state.monkeys.length > 0) setLineWidth(lineRoom(state, columns));
  return columns;
}

/** The temps working now, by M-number, to tell when one leaves. */
function tempsNow(): Map<number, string> {
  return new Map(state.monkeys.flatMap((m, i) => (isTemp(m) ? [[m.number, monkeyName(state, i)] as [number, string]] : [])));
}

/** A message for temps that left since `before` ('' if none). */
function tempsGone(before: Map<number, string>): string {
  const gone = [...before].filter(([n]) => !state.monkeys.some((m) => m.number === n)).map(([, name]) => name);
  return gone.length === 0 ? '' : `${gone.join(', ')} finished ${gone.length === 1 ? 'its' : 'their'} temp job${gone.length === 1 ? '' : 's'} and left. The desk is free.`;
}

/**
 * Loads the game from `storage` (a new game if it's empty) and catches it up
 * on the time away. Returns the message to show for it.
 */
function loadGame(): string {
  // A save from another version of the game is copied aside before it's updated, so it's never lost.
  const savedRaw = storage.read();
  const saved = saveVersions(savedRaw);
  const fromVersion = saved && saved.gameVersion !== GAME_VERSION ? saved.gameVersion || 'an older version' : '';
  const backupPath = fromVersion ? savePath.replace(/(\.json)?$/, `-${saved!.gameVersion ? `v${saved!.gameVersion}` : 'old'}.json`) : '';
  if (backupPath && savedRaw && !existsSync(backupPath)) writeFileSync(backupPath, savedRaw);
  state = deserialize(savedRaw);
  setScientific(state.settings.scientific);
  fitLines();
  achievementsSeen = state.achievements.length;
  freeLettersSeen = state.freeLetters; // letters saved for later wait in the shop, no popup
  const tempsBefore = tempsNow();
  const offline = applyOfflineProgress(state, Date.now());
  advanceBranches(state, Date.now()); // the other branches catch up too
  return [
    fromVersion
      ? `Your save was updated from ${/^\d/.test(fromVersion) ? `v${fromVersion}` : fromVersion} to v${GAME_VERSION}${saved!.version > SAVE_VERSION ? ' (it came from a newer game; some things may not carry over)' : ''}. The old save is kept in ${backupPath}.`
      : '',
    offline >= 1 ? `While you were away your monkeys earned ${formatNumber(offline)} ${theme.currency}.` : '',
    tempsGone(tempsBefore),
  ]
    .filter(Boolean)
    .join(' ');
}

let message = loadGame();
let confirmingReset = false;
/** The yes-or-no question open as a popup (see ask), answered by the next key. */
let confirmQuestion: { question: string; yes: string } | null = null;
let confirmCursor = -1;
/** Asks a yes-or-no question in a popup: [y] (or enter on its row) means yes, any other key no. */
function ask(question: string, yes: string): void {
  confirmQuestion = { question, yes };
  confirmCursor = -1;
  message = '';
}
let flipping: '' | 'ask' | 'done' = ''; // the coin flip screen ([?] from anywhere): asking, or showing how it went
let flipMessage = '';
let newsCursor = 0; // the newspaper's chosen monkey
let newsStart = 0; // when the newspaper started typing out (epoch ms; 0: not yet)
let manuscriptStart = 0; // when the manuscript's note started typing out (epoch ms; 0: not yet)
let introPage = 0; // the intro's page on screen
let introStart = 0; // when it started typing out (epoch ms; 0: not yet)
const SKIPPED = -1e12; // a start time far enough back that any text is all typed out

/** Whether story text is still typing out on screen: the intro or the newspaper. */
function typingOut(): boolean {
  if (!state.introSeen) return !introTyped(introPage, Date.now() - introStart);
  if (state.newspaper.length > 0) return !state.newspaperNote && !newspaperTyped(state, Date.now() - newsStart, process.stdout.columns || 80);
  return !!state.manuscript && !state.manuscriptNote && !manuscriptTyped(state, Date.now() - manuscriptStart, process.stdout.columns || 80);
}
let pickingLetter: boolean | 'free' = false; // picking a letter to buy, or to take for a free letter
let letterLang = ''; // the letter picker's language: '' for English, else 'greek' or 'latin' (Justin, 2026-12-11)
const foreignSeen: Record<string, number> = {}; // free foreign letters already offered, by language
let choosingFocus: '' | 'focus' | 'queue' = ''; // Codebreaking's focus or queue popup (Justin, 2026-12-05)
let showingScript = false;
let scriptCursor = 0;
let contents: '' | 'plays' | 'scenes' = ''; // the script's table of contents, when open
let contentsCursor = 0;
let contentsTab: TextsTab = 'plays'; // the Texts page's tab: plays, foreign texts or codes
let scriptPlay = 0; // index into availablePlays()
let findIndex = -1;
let showingKeys = false;
let showingHelp = false; // the [/] page: every key on the home screen
let showingDev = false;
let showingStats = false;
let showingRoster = false; // the roster of monkeys ([m])
let confirmingFire = false; // [f] in the roster asks first
let rosterCursor = 0; // the chosen monkey's place in rosterOrder
let showingAchievements = false;
let achievementRow = 0;
let showingOffice = false;
let guidingPlant = false; // the landlord's plant: its hint stays on the map until it's put out
let officeLegend: number | null = null; // the office map's legend: null while hidden, else the item its cursor is on
let officeCursor: Cell | null = null; // the selected cell on the office map
let officeGrowing = ''; // id of the room whose new square is being chosen
let sellingRoom = ''; // id of the room [v] offered to sell, waiting for [y]
let buyingRoom: '' | 'room' | 'department' = ''; // choosing what to build on the office map: a room ([r]) or a department's room ([n]) (Justin, 2026-11-27: separate)
let placingRoom: { kind: RoomKind; genre?: Genre; at: [number, number] } | null = null; // a new room being put in place with the arrows
let movingRoom: { id: string; dx: number; dy: number } | null = null; // a room picked up to move
let showingOptions = false;
let showingCompany = false; // the Company page: branches, the regional manager (branch manager in the code), the Bank
let choosingHeir = false; // the popup asking who takes over as regional manager when a new branch opens (Justin, 2026-12-15)
let heirPicked = -1; // the monkey picked to take over; then a popup asks which text the new branch types
let showingProfiles = false; // the save profiles screen, from Options [6]
let profileList: ProfileInfo[] = []; // what each profile holds, read when the screen opens or changes
let namingProfile = -1; // the profile being renamed, or -1
let profileDraft = '';
let deletingProfile = -1; // the profile asked about deleting, or -1
let heldFurniture = -1; // index of the furniture being moved on the office map, or -1
let heldTurned = false; // whether it was turned when picked up, for esc
let heldDoor: { from: Door; side: Side } | null = null; // a door being moved on the office map
let showingDictionary = false;
let dictionaryRow = 0;
let shop: Store | null = null; // the open store; the shop starts closed and space opens and closes it
let lastStore: Store = 'typewriters';
let showingSlots = false;
let selectedSlot = 0; // index into state.slots
let slotDept = 0; // index into departmentGenres(state)
let slotWordDraft: string | null = null;
let upgrading: { kind: UpgradeKind; col: number; row: number; dept?: string } | null = null; // the upgrade popups: a promotion to manager, or the Upgrades store's monkeys of one department
let readingBook = false; // the feng shui book, open from the office map
let readingManagerBook = false; // the manager's book, open from the office map
let officeHelp = false; // the office map's [/] page: how rooms and lounges work
let offeredBook = -1; // the piece hiding a book (feng shui or the manager's), just inspected: [y] reads it
let bookMenu = ''; // its popup: the books you can read there, as a picker prompt
let menuCursor = 0; // the chosen row of the open menu (opening screens, options, dev tools, keys, hiring)
let letterCursor = 0; // the chosen letter in the letter picker, among the letters not owned
let pickCursor = 0; // the chosen choice of a picker on the message line
let homeCursor = 0; // the chosen monkey's row in the home screen's table
let shopCursor = 0; // the chosen item in the open store, counted over all its pages
let officeShop: Store | null = null; // the office map's furniture shop, when open
let lastOfficeStore: Store = 'furniture';
let scriptShop = false; // the script page's shop, when open
let giving: { kind: 'hat'; id: string } | { kind: 'dye'; color: string } | null = null; // the menu of monkeys to give a hat or dye to
let showingInventory = false;
let invRow = 0; // the inventory cursor's row (monkeys, then storage) and item in it
let invCol = 0;
let invHeld: { who: Holder; item: Item } | null = null; // the item being moved in the inventory
// A popup list to pick from: hats for a monkey's hat spot (inventory), or stored furniture for a room (office map).
let picker: { kind: 'hat'; monkey: number } | { kind: 'furniture'; room: string } | null = null;
let pickerCursor = -1;
const pickerChoices = (): string[] => (!picker ? [] : picker.kind === 'hat' ? hatChoices(state, picker.monkey) : storedFitting(state, picker.room));
let pickingDyeColor = false; // choosing which colour to dye
let pickingDepartment = false;
let pickingDeptFor: '' | 'assign' = ''; // choosing a department for a new monkey
let readingTelegrams = false; // the telegrams in Enigma
let showingLibrary = false; // the Library's galleries, from the office map
let libraryCursor = 0; // the gallery chosen
let readingShelf: { id: string; top: number } | null = null; // a book from the Library, open
let namingMonkey = -1; // index of the monkey being named, or -1
let nameDraft = '';

/** Reads data/words.txt: one lowercase word per line. */
function loadWordList(): string[] {
  const path = fileURLToPath(new URL('../../data/words.txt', import.meta.url));
  return readFileSync(path, 'utf8')
    .split(/\r?\n/)
    .filter(Boolean)
    .map((w) => w.toUpperCase());
}

/** Reads every data/plays/*.json. */
function loadPlays(): PlayData[] {
  const dir = fileURLToPath(new URL('../../data/plays/', import.meta.url));
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => JSON.parse(readFileSync(dir + f, 'utf8')) as PlayData);
}

/** Choosing who to hire on HR's list of candidates, before the department popup. */
let hiring = false;
let hiringTemps = false; // HR's list of temps, open (Justin, 2026-11-27: a menu of its own)
let hiringManager = false; // the hire (HR's candidates, then the popup) is for a manager's chair
let keyMenu: { title: string; keys: [string, string][] } | null = null; // a popup of keys: a page's every key ([/]) or the roster's actions ([enter])
let keyMenuCursor = -1;
let pageMenu: Page | null = null; // the [tab] menu (a popup of every page), open: the page it was opened from
let pageMenuCursor = -1;
/** The department popup (Justin, 2026-10-18): for a hire (from: the candidate on HR's list, if one), or to move monkey `monkey`. */
let choosingPost: { kind: 'hire'; from?: number } | { kind: 'temp'; from: number } | { kind: 'move'; monkey: number } | null = null;
let postCursor = 0;

/** The departments the popup offers: all of them for a hire, the others (no manager's chair) for a move. */
function postList(): Post[] {
  if (choosingPost?.kind === 'temp') return hirePosts(state, false).filter((p) => p.job === 'typing').map((p) => ({ ...p, blocked: tempBlocker(state) })); // temps sit in the annex, not the department's seats
  if (choosingPost?.kind !== 'move') return hirePosts(state, hiringManager);
  const m = state.monkeys[choosingPost.monkey];
  return posts(state, false).filter((p) => !m || p.id !== postOf(state, m));
}

/** Hires a monkey (or a manager): HR's list of candidates first once there's an HR office, then the department popup. */
function startHire(managers = false): void {
  const list = hirePosts(state, managers);
  if (!list.some((p) => !p.blocked)) {
    message = managers ? `No manager's chair is free: ${list[0]?.blocked ?? 'no department needs one'}.` : noSeatMessage();
    return;
  }
  hiringManager = managers;
  message = '';
  if (hrAtWork(state)) {
    hiring = true;
    menuCursor = 0;
  } else {
    choosingPost = { kind: 'hire' };
    postCursor = 0;
  }
}

/** Opens the department popup to move monkey `i` (for a manager, to demote it; with no open seat, it can only be fired). */
function startMove(i: number): void {
  if (i < 0 || !state.monkeys[i]) return;
  if (state.monkeys[i].manager && demotePosts(state, i).length === 0) {
    const name = monkeyName(state, i);
    if (!showingRoster) message = `No department has an open seat for ${name}: fire it from the roster ([m]) instead.`;
    else {
      confirmingFire = true;
      ask(`No department has an open seat for ${name}. Fire it instead? It leaves for good; its hat goes into your inventory.`, 'Fire it');
    }
    return;
  }
  choosingPost = { kind: 'move', monkey: i };
  if (postList().length === 0) {
    choosingPost = null;
    message = 'There is no other department to move to yet.';
    return;
  }
  postCursor = 0;
  message = '';
}

/** The department popup's lines. */
function postPopup(): string[] {
  const c = choosingPost!;
  const title = c.kind === 'temp' ? `Which department gets the temp (${formatPrice(tempPrice(state, c.from))} ${theme.currency})?` : c.kind === 'hire' ? `Which department gets the new ${hiringManager ? 'manager' : 'monkey'}?` : state.monkeys[c.monkey]?.manager ? `Demote ${monkeyName(state, c.monkey)} to which department? It loses its manager upgrades.` : `Move ${monkeyName(state, c.monkey)} to which department?`;
  return renderPostPopup(state, title, postList(), postCursor, c.kind === 'hire', c.kind === 'hire' ? c.from : undefined);
}

/** Picks a department in the popup: hires or moves, or says why not. */
function pickPost(p: Post): void {
  const c = choosingPost!;
  if (p.blocked) {
    message = `${postName(state, p)} can't take a monkey: ${p.blocked}.${/office|door|desk|room/.test(p.blocked) ? ' See the office map ([o]).' : ''}`;
    return;
  }
  if (c.kind === 'move') {
    const name = monkeyName(state, c.monkey);
    const was = state.monkeys[c.monkey]?.manager ? departmentName(state, monkeyGenre(state, state.monkeys[c.monkey])) : '';
    if (moveMonkeyTo(state, c.monkey, p.id)) message = was ? `${name} is no longer the ${was} manager and now works in ${postName(state, p)}. Its chair is open: Promote to manager, in the shop.` : `${name} now works in ${postName(state, p)}.`;
    // The roster's cursor stays on the monkey that moved.
    rosterCursor = Math.max(0, rosterOrder(state).indexOf(c.monkey));
    choosingPost = null;
    return;
  }
  if (c.kind === 'temp') {
    if (hireTemp(state, c.from, p.genre)) {
      choosingPost = null;
      hiringTemps = false;
      welcome(state.monkeys.length - 1);
    } else message = `Not enough ${theme.currency}.`;
    return;
  }
  if (hireFor(state, p, c.from)) {
    choosingPost = null;
    hiring = hiringManager = false;
    welcome(state.monkeys.length - 1);
  } else message = `Not enough ${theme.currency}.`;
}

/** Acts on a store item chosen with 1-9 (see storeItems). */
function buyItem(id: string): void {
  if (id === 'rent') {
    const amount = state.rent.owed;
    message = amount <= 0 ? 'The rent is paid.' : payRent(state) ? `You paid ${formatPrice(amount)} ${theme.currency} of rent.` : `Not enough ${theme.currency}.`;
  } else if (id === 'signall') {
    const due = unpaid(state).length;
    const n = signAll(state);
    message = due === 0 ? 'Every check is signed.' : n === due ? `You signed ${n} check${n === 1 ? '' : 's'}.` : `You signed ${n} of ${due} checks. Not enough ${theme.currency} for the rest.`;
  } else if (id.startsWith('sign:')) {
    const i = Number(id.slice(5));
    const m = state.monkeys[i];
    const amount = m?.owed ?? 0;
    if (!m) message = '';
    else if (amount <= 0) message = `${monkeyName(state, i)} is paid up.`;
    else message = signCheck(state, i) ? `You signed ${monkeyName(state, i)}'s check for ${formatPrice(amount)} ${theme.currency}.` : `Not enough ${theme.currency}.`;
  } else if (id === 'train' || id === 'typewriter') {
    const what = id === 'train' ? 'skill' : 'typewriter';
    const team = trainees(state);
    if (team.length === 0) message = 'Temps can\'t be upgraded.';
    else if (team.length === 1) message = buyTyping(team[0], what);
    else if (team.length > 1) {
      upgrading = { kind: what, col: 0, row: 0 };
      message = '';
    }
  } else if (id === 'letter') {
    letterLang = '';
    // Saved letters first; otherwise buying pays now and the letter can be chosen now or saved for later.
    if (unownedLetters(state).length === 0) message = 'Every letter is yours.';
    else if (state.freeLetters > 0 || bankLetter(state)) {
      freeLettersSeen = state.freeLetters;
      pickingLetter = 'free';
      letterCursor = 0;
      message = '';
    } else if (!canAffordLetter(state)) {
      message = 'Not enough Words.';
    }
  } else if (id === 'hire') {
    startHire();
  } else if (id === 'annexdesk') {
    message = buyAnnexDesk(state) ? `A new desk stands in the ${hr.annexName}.` : annexDeskBlocker(state) ? `No desk: ${annexDeskBlocker(state)}. Grow the ${hr.annexName} on the office map.` : 'Not enough Sentences.';
  } else if (id === 'temp') {
    hiringTemps = true;
    menuCursor = 0;
    message = '';
  } else if (id === 'boss') {
    // 'Promote to manager' (Justin, 2026-12-04): managers come up from the ranks, so the item opens the typists to promote.
    message = '';
    if (upgradeColumns(state, 'promote').cols.length === 0) message = 'No department has a typist to promote.';
    else upgrading = { kind: 'promote', col: 0, row: 0 };
  } else if (id === 'assign') {
    if (!canSeatMonkey(state)) message = noSeatMessage();
    else if (assignMonkey(state)) welcome(state.monkeys.length - 1);
    else {
      pickingDeptFor = 'assign';
      message = deptPrompt('Which department gets the new monkey?');
    }
  } else if (id === 'codefocus') {
    openFocus('focus');
  } else if (id.startsWith('fletter:')) {
    // Greek and Latin letters, as English ones: a saved one first, else buy one (Justin, 2026-12-11).
    const lang = id.slice('fletter:'.length);
    if (pickerLetters(state, lang).length === 0) message = 'Every letter is known.';
    else if ((state.foreignFree[lang] ?? 0) > 0 || bankForeignLetter(state, lang)) {
      foreignSeen[lang] = state.foreignFree[lang] ?? 0;
      letterLang = lang;
      pickingLetter = 'free';
      letterCursor = 0;
      message = '';
    } else message = state.words < foreignLetterCost(state, lang) ? 'Not enough Words.' : '';
  } else if (id === 'telegram') {
    readingTelegrams = true;
  } else if (id === 'classical') {
    switchClassical(state);
    message = `The Classical department types ${state.classical === 'greek' ? 'Greek' : 'Latin'} now.`;
  } else if (id.startsWith('research:')) {
    const p = projectOf(id.slice('research:'.length));
    if (!p) return;
    const why = researchBlocker(state, p);
    if (p.id in state.researching) message = addResearcher(state, p.id) ? `Another researcher joins ${p.name}.` : `No free researcher of level ${p.level ?? 0} or more to add.`;
    else if (state.researchQueue.includes(p.id)) message = toggleQueued(state, p.id) ? `${p.name} is out of the queue.` : '';
    else if ((why || state.currency < p.cost) && !queueBlocker(state, p.id)) message = toggleQueued(state, p.id) ? `${p.name} is queued: ${research.name}'s manager starts it when it can.` : '';
    else if (why) message = `${p.name}: ${why}.`;
    else if (state.currency < p.cost) message = `Not enough ${theme.currency}.`;
    else if (startResearch(state, p.id)) message = `${research.name} is researching ${p.name}.`;
  } else if (id === 'keys') {
    showingKeys = true;
    menuCursor = 0;
  } else if (id === 'slots') {
    showingSlots = true;
    if (slotDept >= departmentGenres(state).length) slotDept = 0;
    const asking = departmentGenres(state).findIndex((g) => slotsWanted(state, g) > 0);
    if (asking >= 0 && slotsWanted(state, departmentGenres(state)[slotDept]) === 0) slotDept = asking; // open on a manager's request
    selectedSlot = departmentSlots(state, departmentGenres(state)[slotDept])[0] ?? -1;
  } else if (id === 'department') {
    pickingDepartment = true;
    message = departmentPrompt(state);
  } else if (id.startsWith('upgrades:')) {
    upgrading = { kind: 'dept', col: 0, row: 0, dept: id.slice('upgrades:'.length) };
    message = '';
  } else if (id === 'manager') {
    upgrading = { kind: 'manager', col: 0, row: 0 };
    message = '';
  } else if (id === 'goal') {
    const at = scriptSpot();
    const play = at && getPlay(at.play);
    if (play) message = setGoal(state, play.id) ? `The Typing Department turns to ${play.title}.` : `Can't: ${goalBlocker(state, play.id)}.`;
  } else if (id === 'publish') {
    const at = scriptSpot();
    const play = at && getPlay(at.play);
    if (play && publishFolio(state, play.id)) message = `${play.title} is published as a Folio.${state.published.length === 1 ? ` Build a ${marketing.name} Department on the office map to market it.` : ''}`;
    else message = 'Write every line of it first.';
  } else if (id.startsWith('section:')) {
    buyScriptText();
  } else if (id.startsWith('hat:')) {
    const what = id.slice('hat:'.length);
    if (state.monkeys.length === 1) message = wearHatOn(0, what);
    else {
      giving = { kind: 'hat', id: what };
      menuCursor = 0;
      message = '';
    }
  } else if (id === 'dye') {
    if (!state.monkeys.some((m) => m.hat)) message = 'No monkey is wearing a hat to dye.';
    else {
      pickingDyeColor = true;
      message = dyeColorPrompt();
    }
  } else if (id.startsWith('furniture:')) {
    // It goes where it works first, else in any room it fits.
    const kind = id.slice('furniture:'.length);
    if (!furnitureSpot(state, kind))
      message = `No room for it: it needs ${pieceSize(kind).join(' x ')} free squares in one room${kind === safe.id ? " (a manager's office without a safe)" : ''}. Make space or grow a room on the office map ([o]).`;
    else if (state.sentences < furnitureCost(state, kind)) message = 'Not enough Sentences.';
    else if (buyFurniture(state, kind)) {
      const i = state.furniture.length - 1;
      if (state.settings.autoPlaceFurniture) message = `The ${furnitureName(state, i)} is in.${officeShop ? '' : ' Move it on the office map with [o].'}`;
      else {
        // Placing it yourself: the map opens with the new piece in hand.
        openOffice();
        const f = state.furniture[i];
        officeCursor = { x: f.x, y: f.y };
        heldFurniture = i;
        message = `Where should the ${furnitureName(state, i)} go? [esc] leaves it here.`;
      }
    }
  }
}

/** Puts hat `id` on monkey `i` (or takes it off); returns the message to show. */
function wearHatOn(i: number, id: string): string {
  const m = state.monkeys[i];
  const name = monkeyName(state, i);
  const hatName = hats.find((h) => h.id === id)!.name.toLowerCase();
  if (m.hat === id) return wearHat(state, i, id) ? `${name} takes off its ${hatName}.` : '';
  if (state.sentences < hatCost(state, id)) return noSentences;
  const old = m.hat ? hats.find((h) => h.id === m.hat)!.name.toLowerCase() : '';
  return wearHat(state, i, id) ? `${name} puts on a new ${hatName}.${old ? ` Its ${old} goes into your inventory.` : ''}` : noSentences;
}

/** Dyes monkey `i`'s hat `color` ('' washes it out); returns the message to show. */
function dyeHatOn(i: number, color: string): string {
  const m = state.monkeys[i];
  const name = monkeyName(state, i);
  if (!m.hat) return `${name} isn't wearing a hat.`;
  if (m.hatColor === color) return `${name}'s hat is that colour already.`;
  if (color && state.sentences < dyeCost(state)) return noSentences;
  dyeHat(state, i, color);
  return color ? `${name}'s hat is ${hatColors.find((c) => c.id === color)!.name.toLowerCase()} now.` : `${name}'s hat is washed clean.`;
}

const noSentences = 'Not enough Sentences. They come from long chains of words and from lines of the play.';

/** Why a new monkey can't be seated. */
function noSeatMessage(): string {
  const genres = departmentGenres(state);
  return genres.length > 0 && genres.every((g) => departmentTypists(state, g) >= departmentRules.maxTypists)
    ? 'Every department is full. Open another in the Staff store.'
    : "No free square for a desk. Grow a department's room on the office map ([o]).";
}

/** Rooms on offer by number on the office map: a room for each department without one, then a manager's office for each without one. */
function roomChoices(which = buyingRoom): { kind: RoomKind; genre?: Genre }[] {
  if (which === 'department')
    return [
      ...roomlessDepartments(state).map((genre) => ({ kind: 'department' as const, genre })),
      ...(canBuildLab(state) ? [{ kind: 'lab' as const }] : []),
      ...(canBuildHR(state) ? [{ kind: 'hr' as const }] : []),
      ...(canBuildMarketing(state) ? [{ kind: 'marketing' as const }] : []),
      ...(canBuildCodebreaking(state) ? [{ kind: 'codebreaking' as const }] : []),
      ...(canBuildRecords(state) ? [{ kind: 'records' as const }] : []),
      ...(canBuildAccounting(state) ? [{ kind: 'accounting' as const }] : []),
    ];
  return [
    ...officelessDepartments(state).map((genre) => ({ kind: 'office' as const, genre })),
    ...(canBuildLibrary(state) ? [{ kind: 'library' as const }] : []),
    ...(canBuildAnnex(state) ? [{ kind: 'annex' as const }] : []),
  ];
}

/** The office as the map shows it: with the room being placed or moved where it would go. */
function officeView(): GameState {
  if (!placingRoom && !movingRoom) return state;
  const view = structuredClone(state);
  if (placingRoom) view.office.push({ id: 'new', kind: placingRoom.kind, department: placingRoom.genre ?? '', cells: newRoomCells(placingRoom.kind, placingRoom.at) });
  else if (movingRoom) {
    const { id, dx, dy } = movingRoom;
    const room = view.office.find((r) => r.id === id)!;
    const inRoom = (x: number, y: number) => room.cells.some(([cx, cy]) => cx === x && cy === y);
    view.windows = view.windows.map((w) => (inRoom(w.x, w.y) ? { ...w, x: w.x + dx, y: w.y + dy } : w));
    view.doors = view.doors.filter((d) => !inRoom(d.x, d.y));
    room.cells = room.cells.map(([x, y]) => [x + dx, y + dy]);
    for (const f of view.furniture) if (f.room === id) Object.assign(f, { x: f.x + dx, y: f.y + dy });
  }
  return view;
}

/** The map's cursor: on the top-left square of a room being placed or moved. */
function roomCursor(): { x: number; y: number } | null {
  if (placingRoom) return { x: placingRoom.at[0], y: placingRoom.at[1] };
  if (movingRoom && officeCursor) return { x: officeCursor.x + movingRoom.dx, y: officeCursor.y + movingRoom.dy };
  return officeCursor;
}

/** Whether the room being placed or moved can stand where it is now. */
function roomSpotOk(): boolean {
  if (placingRoom) return roomFitsAt(state, placingRoom.kind, placingRoom.genre ?? '', newRoomCells(placingRoom.kind, placingRoom.at));
  const room = movingRoom && state.office.find((r) => r.id === movingRoom!.id);
  return !!room && roomFitsAt(state, room.kind, room.department, room.cells.map(([x, y]) => [x + movingRoom!.dx, y + movingRoom!.dy]), room.id);
}

/** The message line while placing or moving a room: whether it fits, and the keys. */
function roomSpotPrompt(): string {
  const what = placingRoom ? 'Placing the new room' : `Moving the ${roomName(state, state.office.find((r) => r.id === movingRoom?.id)!)}`;
  const kind = placingRoom?.kind ?? state.office.find((r) => r.id === movingRoom?.id)?.kind;
  const why = kind === 'office' ? "a manager's office must touch its department's room" : 'rooms need empty floor, and two rooms of one kind keep a hallway apart';
  return `${what}: arrows move it, ${roomSpotOk() ? `[enter] ${placingRoom ? 'builds' : 'puts'} it here` : `it can't go here (${why})`}, [esc] cancels.`;
}

/** What the message line says about a newly built room. */
function newRoomMessage(room: Room): string {
  const next = touchingRooms(state, room).filter((r) => doorBetween(state, room, r)).map((r) => `the ${roomName(state, r)}`);
  const served = room.kind === 'break' ? servedBy(state, room).map((r) => `the ${roomName(state, r)}`) : [];
  const lounge = room.kind === 'department' ? loungeOf(state, room) : undefined;
  return [
    `You have a new room, the ${roomName(state, room)}, ${next.length > 0 ? `with a door straight into ${next.join(' and ')}` : 'with a hallway to the rest of the office'}.`,
    ...(served.length > 0 ? [`It's the lounge of ${served.join(' and ')}.`] : []),
    ...(lounge ? [`Its lounge is the ${roomName(state, lounge)}.`] : []),
    ...(room.kind === 'office' ? ["It comes with a manager's desk. Hire a manager in the Staff store."] : []),
    ...(room.kind === 'lab' ? ['Hire researchers for it in the Staff store.'] : []),
    ...(room.kind === 'annex' ? [`Temps sit at its desks while they stay. It comes with ${hr.annexDesks} desk; buy more in the Staff store.`] : []),
    ...(room.kind === 'hr' ? [`Hire ${hr.name} monkeys for it in the Staff store: Recruiters show and improve candidates, Negotiators talk prices and pay down.`] : []),
    ...(room.kind === 'marketing' ? ['Hire marketing monkeys for it in the Staff store: they earn royalties on finished scenes and Folios.'] : []),
    ...(room.kind === 'library' ? [`Every finished play, text and Folio is shelved here. [i] on it to go in.${latinUnlocked(state) ? ' A book in Latin waits on its first shelf, and the Greek department is now the Classical department.' : ''}`] : []),
    ...(room.kind === 'codebreaking' ? ['Hire codebreakers for it in the Staff store: they try combinations on a safe you found.'] : []),
    ...(room.kind === 'accounting' ? [`Hire accountants for it in the Staff store: one for each bill (${accounting.duties.map((d) => d.name.toLowerCase()).join(', ')}), each paying it the moment it comes due.`] : []),
    ...(room.kind === 'records' ? [`Hire records clerks for it in the Staff store: they write down the monkeys' grammatical sentences, ${records.bookSize} to a book, and full books go to the ${library.name}.`] : []),
  ].join(' ');
}

/** The office map's furniture shop: under the map when the screen is tall enough for both, else on its own. */
function officeShopScreen(columns: number): string {
  const both = renderOffice(state, '', officeCursor, -1, false, null, columns, renderShop(state, officeShop!, shopCursor, message, columns, true, undefined, true));
  const height = process.stdout.rows ? heightNow() : 0;
  return height > 0 && both.split('\n').length > height ? renderShop(state, officeShop!, shopCursor, message, columns, false, undefined, true) : both;
}

/** How many rows each scrolling list shows when the window's size isn't known. */
const defaultRows = {
  roster: rosterPageRows,
  dictionary: dictionaryPageRows,
  achievements: achievementPageRows,
  contents: contentsPageSize,
  script: scriptPageSize,
  news: latelyShown,
  book: 22,
};
/** How many rows each scrolling list showed in the last draw (sized to the window), for paging between draws. */
const shownRows = { ...defaultRows };

/** Rows of a book the screen has room for. */
function bookHeight(): number {
  return shownRows.book;
}

/** Opens the office map with the cursor in the top-left corner of the first room. */
/** Closes every screen, menu and popup: back to the home screen. */
function goHome(): void {
  showingScript = showingKeys = showingHelp = showingDev = showingStats = showingRoster = showingAchievements = false;
  showingCompany = false;
  showingOffice = showingOptions = showingDictionary = showingSlots = showingInventory = showingLibrary = showingProfiles = false;
  namingProfile = deletingProfile = -1;
  readingBook = readingManagerBook = officeHelp = readingTelegrams = scriptShop = hiring = hiringTemps = hiringManager = false;
  pickingDyeColor = pickingDepartment = false;
  buyingRoom = '';
  upgrading = null;
  confirmingFire = false;
  contents = '';
  pickingDeptFor = '';
  choosingFocus = '';
  choosingHeir = false;
  heirPicked = -1;
  flipping = '';
  shop = officeShop = null;
  giving = picker = choosingPost = readingShelf = invHeld = null;
  officeLegend = null;
  officeGrowing = sellingRoom = '';
  offeredBook = -1;
  message = '';
}

/**
 * The page open now, for the navigation bar, or null on a screen inside one
 * (a book, a picker, help, a question). `drawn`: the page as drawn, under a
 * popup or a question on the message line, which keeps its tabs row so
 * nothing under them moves.
 */
function currentPage(drawn = false): Page | null {
  const over = upgrading || picker || choosingPost || keyMenu || pageMenu || choosingFocus || choosingHeir || pickerOpen() || namingMonkey >= 0 || confirmingFire;
  if ((over && !drawn) || flipping || readingTelegrams || readingShelf || showingLibrary || pickingLetter || giving || hiring || hiringTemps) return null;
  if (confirmingReset || showingHelp || showingDev || showingKeys || showingSlots) return null;
  if (showingOffice) return readingBook || readingManagerBook || officeHelp ? null : 'office';
  if (showingInventory || showingRoster) return 'monkeys';
  if (showingScript) return 'texts';
  if (showingStats || showingDictionary || showingAchievements) return 'records';
  if (showingOptions) return 'options';
  if (showingCompany) return 'company';
  return shop === 'research' ? 'research' : shop ? 'shop' : 'home';
}

/** The open page's tab, on pages that have tabs. */
function currentTab(): Tab | undefined {
  if (showingInventory) return 'inventory';
  if (showingRoster) return 'roster';
  if (showingStats) return 'statistics';
  if (showingAchievements) return 'achievements';
  if (showingDictionary) return 'dictionary';
  return undefined;
}

/** Opens a page of the navigation bar, or one of its tabs. */
function goTo(target: Page | Tab): void {
  goHome();
  if (target === 'shop' || target === 'research') {
    shop = target === 'research' ? 'research' : lastStore;
    shopCursor = 0;
  } else if (target === 'monkeys' || target === 'roster') showingRoster = true;
  else if (target === 'inventory') {
    showingInventory = true;
    invHeld = null;
  } else if (target === 'office') openOffice();
  else if (target === 'texts') openScript();
  else if (target === 'records' || target === 'statistics') showingStats = true;
  else if (target === 'achievements') showingAchievements = true;
  else if (target === 'dictionary') {
    showingDictionary = true;
    dictionaryRow = 0;
  } else if (target === 'options') {
    showingOptions = true;
    menuCursor = 0;
  } else if (target === 'company') {
    showingCompany = true;
    menuCursor = 0;
  }
}

function openOffice(): void {
  showingOffice = true;
  officeShop = null;
  officeLegend = null;
  heldFurniture = -1;
  officeGrowing = sellingRoom = '';
  buyingRoom = '';
  placingRoom = movingRoom = null;
  message = '';
  if (!officeCursor) {
    const [x, y] = state.office[0].cells[0];
    officeCursor = { x, y };
  }
}

/** Opens a new branch with monkey `heir` taking over this one as regional manager; returns the message. */
function openBranchWith(heir: number, text: string): string {
  const boss = branchManager(state);
  const leaving = boss ? monkeyName(state, state.monkeys.indexOf(boss)) : 'The regional manager';
  const staying = monkeyName(state, heir);
  const before = state.branchName;
  if (!openBranch(state, heir, text)) return `Can't open a branch: ${openBranchBlocker(state) || 'pick a manager with the upgrades'}.`;
  afterBranchChange();
  return `${state.branchName} is open, typing ${getPlay(text)?.title ?? text}: ${leaving} runs it, with a fast Senior typist and the whole alphabet. ${staying} runs ${before} now.`;
}

/** The tutorial tip showing now, once nothing of the opening is (see tips in config.ts). */
function currentTip(): (typeof tipRules)[number] | undefined {
  if (!state.introSeen || state.newspaper.length > 0 || state.manuscript || state.rent.letter || state.keyNote) return undefined;
  return tipRules.find((t) => t.id === state.tip);
}

/** Does what a Company page row says (see companyRows); returns the message. */
function companyAct(act: CompanyAct | null): string {
  if (!act) return '';
  if (act.kind === 'switch') {
    const name = state.branches[act.branch]?.name ?? '';
    if (!switchBranch(state, act.branch)) return '';
    afterBranchChange();
    return `Welcome to ${name}.`;
  }
  if (act.kind === 'open') {
    const why = openBranchBlocker(state);
    if (why) return `Can't open a branch: ${why}.`;
    choosingHeir = true;
    menuCursor = 0;
    return '';
  }
  if (act.kind === 'promote') {
    const why = branchPromoteBlocker(state, act.monkey);
    if (why) return `${monkeyName(state, act.monkey)} can't be promoted: ${why}.`;
    promoteToBranchManager(state, act.monkey);
    return `${monkeyName(state, act.monkey)} is the regional manager now: it runs the branch. Its department needs a new manager.`;
  }
  if (act.kind === 'auto') {
    state.branchAuto = !state.branchAuto;
    return state.branchAuto ? 'The regional manager is at work.' : 'The regional manager waits for you.';
  }
  const amount = act.currency === 'bananas' ? holding(state, act.currency) * sellShare : Math.floor(holding(state, act.currency) * sellShare);
  return sellToBank(state, act.currency, amount) ? `Sold for ${formatPrice(creditsFor(act.currency, amount))} credits.` : 'Nothing to sell.';
}

/** After moving to another branch: the views that point into a branch's office or monkeys start over. */
function afterBranchChange(): void {
  officeCursor = null;
  homeCursor = 0;
  rosterCursor = 0;
  menuCursor = 0;
  fitLines();
}

/** Opens the script browser on the play you're working on. */
function openScript(): void {
  showingScript = true;
  scriptShop = false;
  contents = '';
  const work = currentWork(state);
  if (work) {
    scriptPlay = Math.max(0, availablePlays().findIndex((p) => p.id === work.play));
    scriptCursor = work.index;
  }
}

/** Where the script page's cursor is, for its shop. */
function scriptSpot(): ScriptSpot {
  return { play: availablePlays()[scriptPlay]?.id ?? '', line: scriptCursor };
}

/** Buys the whole text (w) under the script page's cursor. */
function buyScriptText(): void {
  const play = availablePlays()[scriptPlay];
  if (!play) return;
  message = buySection(state, play.id)
    ? `You bought ${play.title}.`
    : `Can't buy ${play.title}: it's owned already or you need more ${theme.currency}.`;
}

/** Buys a skill level or a typewriter for monkey `i`; returns the message to show. */
/** Buys one upgrade from the Upgrades popup (see UpgradeAct), with what happened in a message ('' for a plain level). */
function buyUpgrade(i: number, act: UpgradeAct): string {
  const m = state.monkeys[i];
  const name = monkeyName(state, i);
  if (!m) return '';
  switch (act) {
    case 'skill':
      return buyTyping(i, 'skill');
    case 'raise':
      return buyTyping(i, 'typewriter');
    case 'manager':
      return upgradeManager(state, i) ? `${name}'s department works harder.` : 'Not enough Bananas.';
    case 'level':
      return buyLevel(state, i) ? '' : `Not enough ${theme.currency}.`;
    case 'seniority':
      // The step grows the stat its job leans on most (Justin, 2026-12-15).
      return buySeniority(state, i) ? `${name} gains seniority: ${jobTitle(m)} now, ${statName(statsUsed(m)[0])} +${monkeyStats.perSeniority}.` : `Not enough ${theme.currency}.`;
    case 'training':
      if (!canTrain(state, i)) return `${name}'s combos already start at the cap.`;
      return buyTraining(state, i) ? `${name} finishes a course of combo training: its combos start at x${comboStart(m).toFixed(1)}.` : 'Not enough Sentences.';
    default:
      return 'Temps can\'t be upgraded.';
  }
}

function buyTyping(i: number, what: 'skill' | 'typewriter'): string {
  const m = state.monkeys[i];
  const name = monkeyName(state, i);
  if (what === 'typewriter') {
    if (!raiseOpen(m)) return `${name} needs seniority before its next raise.`;
    return buyTypewriter(state, i) ? `${name} got a raise: ${isTypist(m) ? 'skill' : 'level'} cap ${isTypist(m) ? skillCap(m) : levelCap(m)}, paid ${Math.round(payShare(m) * 100)}% of what it earns.` : `Not enough ${theme.currency}.`;
  }
  if (m.skill >= skillCap(m)) return `${name} won't learn more without a raise.`;
  return buyFasterTyping(state, i) ? '' : `Not enough ${theme.currency}.`;
}

/** Whether a key is one of the open store's own (see shopKey); other keys still work as on the home screen. */
function isShopKey(str: string | undefined, key: { name?: string }): boolean {
  return ['up', 'down', 'left', 'right', 'return', 'enter', 'escape', 'space'].includes(key.name ?? '') || (!!str && /^[1-9[\]i]$/.test(str));
}

/**
 * A key in an open store (the main shop or the office map's): up/down choose,
 * enter or 1-9 buy, [ ] or left/right switch stores, i inspects, esc (or
 * space, in the main shop) closes. Returns the store now open, or null once closed.
 */
function shopKey(store: Store, str: string | undefined, key: { name?: string }): Store | null {
  const at = store === 'script' ? scriptSpot() : undefined;
  const items = storeChoices(state, store, -1, at);
  const page = Math.floor(shopCursor / storePageSize);
  if (key.name === 'escape' || (key.name === 'space' && (store === shop || store === 'script'))) return null;
  if (key.name === 'up' || key.name === 'down') {
    if (items.length > 0) shopCursor = (shopCursor + (key.name === 'up' ? items.length - 1 : 1)) % items.length;
  } else if (key.name === 'left' || key.name === 'right' || str === '[' || str === ']') {
    const open = openStores(state, store, store === officeShop);
    const back = key.name === 'left' || str === '[';
    shopCursor = 0;
    return open[(open.indexOf(store) + (back ? open.length - 1 : 1)) % open.length];
  } else if (key.name === 'return' || key.name === 'enter') {
    const item = items[shopCursor];
    if (item?.id) buyItem(item.id);
  } else if (str && /^[1-9]$/.test(str)) {
    const at = page * storePageSize + Number(str) - 1;
    if (items[at]?.id) {
      shopCursor = at;
      buyItem(items[at].id!);
    }
  } else if (str === 'i') {
    const item = items[shopCursor];
    message = item ? inspectItem(item.id) : 'Nothing to inspect.';
  }
  // Buying can change what's for sale; keep the cursor on an item.
  shopCursor = Math.max(0, Math.min(shopCursor, storeChoices(state, store, -1, at).length - 1));
  return store;
}

/** The game's height when the terminal doesn't say how tall it is: the tallest screen seen or measured this session (see tallestPage). */
let gameHeight = 0;
let measuredAt = 0;

/** The tallest of the pages in the [tab] menu as they'd look now, each with its tabs row. */
function tallestPage(columns: number): number {
  const play = availablePlays()[scriptPlay]?.id ?? '';
  const pages = [
    renderScreen(state, '', null, columns, -1, 0, homeChosen(state, homeCursor)),
    renderRoster(state, rosterCursor, '', columns) + '\n',
    renderInventory(state, 0, 0, null, '', columns) + '\n',
    renderOffice(officeView(), '', officeCursor, -1, false, null, columns),
    renderScript(state, play, scriptCursor, '', columns),
    renderStats(state, columns) + '\n',
    renderAchievements(state, 0, columns) + '\n',
    renderDictionary(state, 0, columns) + '\n',
    renderOptions(state, columns),
    ...(pagesFor(state).includes('company') ? [renderCompany(state, -1, 'x', columns)] : []),
    renderProfiles(state, profileList, profiles.active, -1, 'x', columns),
    ...(labRoom(state) ? [renderShop(state, 'research', -1, '', columns)] : []),
  ];
  return Math.max(...pages.map((p) => p.split('\n').length));
}

/** The game's height on screen: the terminal's (less a line, for the prompt), or the tallest page's when the terminal doesn't say. */
function heightNow(): number {
  const rows = process.stdout.rows || 0;
  return rows > 0 ? rows - 1 : gameHeight;
}

function draw() {
  if (shop === 'payroll') state.payroll.seen = true; // the report is read once its store is open
  const columns = fitLines();
  // Menu items showing now keep their places; ones that show up later go under them.
  noteRevealed(state, revealKeys(state));
  // A free letter pops up the letter picker, once nothing else is waiting on an answer.
  // Only a new one: letters saved for later wait in the shop.
  if (state.freeLetters < freeLettersSeen) freeLettersSeen = state.freeLetters;
  if (!pickingLetter && state.freeLetters > freeLettersSeen && unownedLetters(state).length > 0 && !pickerOpen() && !giving && namingMonkey < 0) {
    freeLettersSeen = state.freeLetters;
    letterLang = '';
    pickingLetter = 'free';
    letterCursor = 0;
  }
  // The same for a free Greek or Latin letter.
  for (const lang of foreignLanguages(state)) {
    const free = state.foreignFree[lang] ?? 0;
    if (free < (foreignSeen[lang] ?? 0)) foreignSeen[lang] = free;
    if (!pickingLetter && free > (foreignSeen[lang] ?? 0) && pickerLetters(state, lang).length > 0 && !pickerOpen() && !giving && namingMonkey < 0) {
      foreignSeen[lang] = free;
      letterLang = lang;
      pickingLetter = 'free';
      letterCursor = 0;
    }
  }
  // New achievements get a message (offline ones too, on the first draw).
  const fresh = state.achievements.slice(achievementsSeen);
  if (fresh.length > 0) {
    achievementsSeen = state.achievements.length;
    const names = fresh.map((id) => achievements.find((a) => a.id === id)?.name ?? id);
    message =
      (message ? `${message}   ` : '') +
      (names.length > 3
        ? `${names.length} achievements unlocked! [a] to see them.`
        : `Achievement unlocked: ${names.join(', ')}! [a] to see ${names.length === 1 ? 'it' : 'them'}.`);
  }
  // Clear the screen and move the cursor home, then redraw.
  // A picker is a popup (promptBox), not a line on the screen.
  const shown = pickerOpen() ? '' : message;
  const pick = giving && (giving.kind === 'hat' ? hatPick(state, giving.id) : dyePick(state, giving.color));
  const page = currentPage(true);
  const nav = page ? pageTabsRow(page, currentTab()) : [];
  const navHeight = nav.length;
  const rows = process.stdout.rows || 0;
  // Any line still wider than the terminal wraps at the end of a word rather than mid-word.
  const wrapped = (screen: string) => screen.split('\n').flatMap((l) => wrapAnsi(l, columns)).join('\n');
  // Lists as long as the page has room for (at their defaults when the terminal doesn't say its size),
  // each page brought to its height so nothing moves as its cursor moves or a message shows (see fitPage).
  const pageHeight = rows > 0 ? heightNow() - navHeight : 0;
  let scrolls = false;
  const fit = (list: keyof typeof shownRows, render: (n: number, message: string) => string, total: number, panel = '') => {
    const fitted = fitPage(render, { base: defaultRows[list], total, height: pageHeight, columns, message: shown, panel });
    shownRows[list] = fitted.rows;
    scrolls = fitted.scrolls;
    return fitted.screen;
  };
  shownRows.book = Math.max(5, (rows > 0 ? heightNow() : 30) - 8);
  // The home screen's LATELY is fitted as it is without the shop (the home under the shop has no
  // message or cursor), and the shop goes over that same screen, so opening the shop moves nothing.
  // Its floor is latelyShown, not minListRows: the news shows at least as many items as it always did.
  const homeScreen = () => {
    const homeRows = Math.max(0, heightNow() - navHeight);
    const chosen = homeChosen(state, homeCursor);
    if (shop === 'research') return renderScreen(state, shown, shop, columns, shopCursor, homeRows, chosen);
    const home = fitRows((n) => wrapped(renderScreen(state, shop ? '' : shown, null, columns, shop ? -1 : menuCursor, homeRows, chosen, n)), latelyShown, pageHeight, latelyShown);
    shownRows.news = home.rows;
    return shop ? renderScreen(state, shown, shop, columns, shopCursor, homeRows, chosen, shownRows.news) : home.screen;
  };
  const play = availablePlays()[scriptPlay];
  const scriptPage = (panel = '') => fit('script', (n, m) => renderScript(state, play?.id ?? '', scriptCursor, m, columns, '', n), play?.lines.length ?? 0, panel);
  const contentsPlay = contents === 'scenes' ? (play ?? null) : null;
  if (!state.introSeen && introStart === 0) introStart = Date.now();
  if (state.newspaper.length > 0 && !state.newspaperNote && newsStart === 0) newsStart = Date.now();
  if (state.manuscript && !state.manuscriptNote && manuscriptStart === 0) manuscriptStart = Date.now();
  const under = !state.introSeen
    ? renderIntro(introPage, Date.now() - introStart, columns)
    : flipping
    ? renderCoinFlip(state, flipping === 'ask', flipMessage, columns)
    : readingTelegrams
    ? renderTelegrams(state, columns)
    : readingShelf
    ? renderBook(state, readingShelf.id, readingShelf.top, bookHeight(), columns)
    : showingLibrary
    ? renderLibrary(state, libraryCursor, shown, columns)
    : pickingLetter
    ? renderLetterPicker(state, pickingLetter === 'free', letterCursor, message, columns, letterLang)
    : pick
    ? renderMonkeyPicker(state, pick.title, pick.notes, menuCursor, shown, columns)
    : showingInventory
    ? renderInventory(state, invRow, invCol, invHeld, shown, columns)
    : hiringTemps
    ? renderTemps(state, choosingPost ? '' : shown, columns, choosingPost ? -1 : menuCursor)
    : hiring
    ? renderCandidates(state, choosingPost ? '' : shown, columns, choosingPost ? -1 : menuCursor, hiringManager)
    : showingScript && contents
    ? fit('contents', (n, m) => renderContents(state, contentsPlay?.id ?? null, contentsCursor, m, columns, contentsTab, n), contentsPlay ? contentsPlay.scenes.length : contentsTab === 'codes' || contentsTab === 'mail' ? 0 : tabPlays(contentsTab).length)
    : showingCompany
    ? renderCompany(state, menuCursor, shown, columns)
    : showingOptions && showingProfiles
    ? renderProfiles(state, profileList, profiles.active, menuCursor, message, columns)
    : showingOptions
    ? renderOptions(state, columns, menuCursor, profiles.names[profiles.active])
    : showingOffice && lightsOff(state)
    ? renderLightsOff(state, columns)
    : showingOffice && readingBook
    ? renderFengShuiBook(state)
    : showingOffice && readingManagerBook
    ? renderManagerBook(state, columns)
    : showingOffice && officeHelp
    ? renderOfficeHelp(state, columns)
    : showingOffice && officeShop
    ? officeShopScreen(columns)
    : showingOffice
    ? renderOffice(officeView(), shown, roomCursor(), heldFurniture, officeGrowing, heldDoor?.side ?? null, columns, '', officeLegend)
    : showingAchievements
    ? fit('achievements', (n) => renderAchievements(state, achievementRow, columns, n), achievements.length)
    : showingRoster
    ? fit('roster', (n, m) => renderRoster(state, rosterCursor, m, columns, n), state.monkeys.length)
    : showingStats
    ? renderStats(state, columns)
    : showingDictionary
      ? fit('dictionary', (n) => renderDictionary(state, dictionaryRow, columns, n), Math.ceil(dictionaryWords(state).length / dictionaryColumns))
      : showingScript && scriptShop
    ? scriptPage(renderShop(state, 'script', shopCursor, shown, columns, true, scriptSpot()))
    : showingScript
    ? scriptPage()
    : showingDev
      ? renderDevMenu(state, shown, columns, menuCursor)
      : showingKeys
      ? renderKeysMenu(state, shown, columns)
      : showingSlots
        ? renderSlotsMenu(state, departmentGenres(state)[slotDept], selectedSlot, slotWordDraft, shown, columns)
        : showingHelp
          ? renderHomeKeys(state)
          : homeScreen();
  // The navigation bar, right under the title bar, on every page.
  const withNav = page ? ((lines) => [lines[0], ...nav, ...lines.slice(1)].join('\n'))(under.split('\n')) : under;
  // The department popup over whatever screen it was opened from, with any message under it.
  const deptCells = upgrading?.kind === 'dept' ? upgradeCells(state, upgrading.dept ?? '') : null;
  const upgrade = upgrading && (deptCells ? { cols: [{ heading: deptCells.heading, cells: deptCells.cells }] } : upgradeColumns(state, upgrading.kind));
  const upgradeTitle = deptCells ? 'Upgrade which monkey?' : upgrading?.kind === 'promote' ? 'Promote which monkey to manager?' : upgrading?.kind === 'manager' ? 'Upgrade which manager?' : upgrading?.kind === 'typewriter' ? 'Give a raise to which monkey?' : 'Faster typing for which monkey?';
  // The newspaper covers everything until a monkey is hired from it.
  const popup = confirmQuestion ? confirmBox(confirmQuestion.question, confirmQuestion.yes, confirmCursor) : state.rent.letter ? renderLetter(rentRules.letter) : state.keyNote && !state.newspaper.length ? renderLetter(keyNoteText(state)) : state.night ? renderNightReport(state) : currentTip() ? renderTip(currentTip()!.title, currentTip()!.text, currentTip()!.page ? pageNames[currentTip()!.page!] : '') : state.applicants.length > 0 && !placingRoom ? renderApplicants(state, menuCursor) : state.newspaper.length > 0 && state.newspaperNote ? renderNote(openingRules.newspaper.note) : state.manuscript && state.manuscriptNote ? renderNote(openingRules.manuscript.note) : state.newspaper.length > 0 ? renderNewspaper(state, newsCursor, Date.now() - newsStart, columns) : state.manuscript ? renderManuscript(state, Date.now() - manuscriptStart, columns) : choosingHeir && heirPicked >= 0 ? menuBox(`Which text will the new branch type?`, branchTexts(state).slice(0, 9).map((id) => getPlay(id)?.title ?? id), menuCursor) : choosingHeir ? menuBox(heirTitle(state), heirChoices(state).map((c) => c.text), menuCursor) : choosingFocus ? menuBox(choosingFocus === 'focus' ? `What should ${codebreaking.name} work on?` : `Queue for ${codebreaking.name}'s manager (${state.codebreakQueue.length}/${codebreakQueueSize(state)}): pick to add or take out`, focusChoices(state).map((c) => c.text), menuCursor) : linePicker() ? promptBox(linePicker(), pickCursor) : upgrade ? columnBox(upgradeTitle, upgrade.cols, upgrading, `[arrows] choose   [enter] ${upgrading?.kind === 'promote' ? 'promote' : 'buy'}   [esc] done`, columns) : pageMenu ? menuBox('Go to', pagesFor(state).map((p) => (p === pageMenu ? `${pageNames[p]}  ${dim('(here)')}` : pageNames[p])), pageMenuCursor, undefined, 'Restart: a new game') : keyMenu ? keyBox(keyMenu.title, keyMenu.keys, keyMenuCursor) : choosingPost ? postPopup() : picker?.kind === 'hat' ? renderHatPicker(state, picker.monkey, pickerCursor) : picker ? renderFurniturePicker(state, picker.room, pickerCursor) : null;
  // The popup's message wraps inside the popup's indent (see overlay).
  const box = popup && [...popup, ...(message && !pickerOpen() ? ['', ...wrapAnsi(` ${bold(message)}`, Math.max(20, columns - 4))] : [])];
  const full = wrapped(withNav);
  // Every screen as tall as the window (or, when the terminal doesn't say, the tallest page), so nothing moves between them.
  if (rows === 0) {
    gameHeight = Math.max(gameHeight, full.split('\n').length, box ? box.length + 2 : 0);
    if (Date.now() - measuredAt > 2000) {
      measuredAt = Date.now();
      gameHeight = Math.max(gameHeight, tallestPage(columns));
    }
  }
  // Spread before the popup goes over it, so the popup isn't split by the spacing (a fitted page is
  // the page's height already, unless the terminal doesn't say its size).
  const filled = (scrolls ? fillUnderList : spreadHeight)(full, heightNow());
  const screen = box ? overlay(filled, box, columns) : filled;
  drawn = { lines: screen.split('\n'), top: screenTop(screen, rows, state.settings.screenAtTop) };
  // Whatever the mouse is over is highlighted, as the menus' cursor is.
  const lines = [...drawn.lines];
  const over = hoverTarget();
  if (over) lines[over.line] = inverseSpan(lines[over.line], over.from, over.to);
  const shownScreen = lines.join('\n');
  process.stdout.write(
    (state.settings.mouse ? mouseOn : mouseOff) +
      terminalFrame(state.settings.lightBackground ? forLightBackground(shownScreen) : lightTerminal ? lightShade(shownScreen) : shownScreen, rows, columns, state.settings.screenAtTop),
  );
}

/** Where the mouse is (null: not over the game, or the keys moved since), and whether the arrow keys or wheel moved a cursor last. */
let hover: { row: number; col: number } | null = null;
let navigated = false;

function hoverTarget() {
  return state.settings.mouse && hover ? targetAt(drawn.lines, drawn.top, hover.row, hover.col, !!pickingLetter) : undefined;
}

/**
 * Menus hide their cursor until the arrow keys or the wheel move it (Justin,
 * 2026-10-16); enter keeps it, any other key hides it again. Moving the mouse
 * hides it too, since then what's under the mouse is highlighted.
 */
function noteKey(name: string | undefined) {
  if (['up', 'down', 'left', 'right'].includes(name ?? '')) {
    navigated = true;
    hover = null;
  } else if (name !== 'return' && name !== 'enter') navigated = false;
  showCursors(navigated);
}

function onMouse(e: MouseEvent) {
  if (e.kind === 'move') {
    const before = hoverTarget();
    hover = { row: e.row, col: e.col };
    const after = hoverTarget();
    const moved = navigated || before?.line !== after?.line || before?.from !== after?.from;
    navigated = false;
    showCursors(false);
    if (moved) draw();
    return;
  }
  const press = mousePress(e, drawn.lines, drawn.top, !!pickingLetter, navigated);
  if (!press) return;
  pressKey(press.str, { name: press.name });
}

/**
 * The open list's cursor back to its first choice, for the up or down press
 * that shows a hidden cursor (Justin, 2026-10-21: "make sure the highlight
 * starts at the first selection in the list"). False on screens whose arrows
 * move something else (the office map, the script, pages that scroll), which
 * take the press as usual.
 */
function toFirstChoice(): boolean {
  if (upgrading) upgrading.col = upgrading.row = 0;
  else if (pageMenu) pageMenuCursor = 0;
  else if (keyMenu) keyMenuCursor = 0;
  else if (choosingPost) postCursor = 0;
  else if (picker) pickerCursor = 0;
  else if (linePicker()) pickCursor = 0;
  else if (pickingLetter) letterCursor = 0;
  else if (flipping || readingTelegrams || readingShelf || namingMonkey >= 0 || confirmingReset || confirmingFire) return false;
  else if (showingLibrary) libraryCursor = 0;
  else if (giving || hiring || hiringTemps || choosingFocus || choosingHeir || showingOptions || showingDev || showingKeys) menuCursor = 0;
  else if (showingInventory) invRow = invCol = 0;
  else if (showingOffice) {
    if (!officeShop) return false;
    shopCursor = 0;
  } else if (showingScript) {
    if (contents) contentsCursor = 0;
    else if (scriptShop) shopCursor = 0;
    else return false;
  } else if (showingRoster) rosterCursor = 0;
  else if (showingStats || showingDictionary || showingAchievements || showingSlots || showingHelp) return false;
  else if (shop) shopCursor = 0;
  else homeCursor = menuCursor = 0;
  return true;
}

/** A key press, from the keyboard or the mouse. */
function pressKey(str: string | undefined, key: { name?: string; ctrl?: boolean }) {
  const showing = !navigated && (key.name === 'up' || key.name === 'down');
  noteKey(key.name);
  if (showing && toFirstChoice()) return draw();
  handleKey(str, key);
}

/** The screen last drawn and the terminal row its first line is on, for mouse clicks. */
let drawn: { lines: string[]; top: number } = { lines: [], top: 1 };

function quit() {
  save(state, storage);
  process.stdin.setRawMode?.(false);
  process.stdout.write(mouseOff + '\x1b[?25h');
  console.log(`\nSaved to ${savePath}. Bye!`);
  process.exit(0);
}

/** Opens the save profiles screen (Options [6]), the chosen profile the one being played. */
function openProfiles(): void {
  save(state, storage);
  refreshProfiles();
  showingProfiles = true;
  menuCursor = profiles.active;
}

/** Reads what each save profile holds again, after the files change. */
function refreshProfiles(): void {
  profileList = profileInfo(basePath, profiles);
}

function profileNamePrompt(): string {
  return `Name profile ${namingProfile + 1}: ${profileDraft}_   (enter to save, esc to cancel)`;
}

/** Saves the game being played, then plays another profile: its save, or a new game if it's empty. */
function switchProfile(slot: number): void {
  save(state, storage);
  profiles.active = slot;
  writeProfiles(basePath, profiles);
  savePath = profilePath(basePath, slot);
  storage = fileStorage(savePath);
  const fresh = profileList[slot]?.empty ?? true;
  const loaded = loadGame();
  goHome();
  officeCursor = null;
  heldFurniture = -1;
  rosterCursor = scriptPlay = scriptCursor = libraryCursor = homeCursor = menuCursor = 0;
  introPage = introStart = newsStart = manuscriptStart = 0;
  if (fresh) save(state, storage);
  message = [fresh ? `A new game starts in ${profiles.names[slot]}.` : `Now playing ${profiles.names[slot]}.`, loaded].filter(Boolean).join(' ');
}

/** A prompt listing the departments with room, keys 1-4. */
function deptPrompt(question: string): string {
  const choices = departmentsWithRoom(state).map(
    (g, i) => `[${i + 1}] ${departmentName(state, g)} (${departmentTypists(state, g)}/${departmentRules.maxTypists})`,
  );
  return `${question} ${choices.join('   ')}   (any other key cancels)`;
}

function namePrompt(): string {
  return `Name ${monkeyName(state, namingMonkey)}: ${nameDraft}_   (enter to save, esc to cancel, empty for a famous name)`;
}

/** A new monkey arrives with a name of its own; [n] renames it any time. */
function welcome(index: number) {
  message = `Say hello to ${monkeyName(state, index)}. ([n] renames a monkey any time.)`;
}

function startNaming(index: number) {
  namingMonkey = index;
  nameDraft = state.monkeys[index].name;
  message = namePrompt();
}

/** Whether a picker is waiting on the message line (which monkey, which department, which letter...). */
/** The open picker's prompt, shown as a popup (promptBox): a picker's message, or the books on a shelf just inspected. */
function linePicker(): string {
  return pickerOpen() ? message : offeredBook >= 0 ? bookMenu : '';
}

function pickerOpen(): boolean {
  return !!(pickingDeptFor || pickingDyeColor || pickingDepartment || buyingRoom);
}

/** Opens Codebreaking's focus or queue popup (Justin, 2026-12-05: one focus for the whole department; a manager queues). */
function openFocus(kind: 'focus' | 'queue') {
  if (focusChoices(state).length === 0) {
    message = `${codebreaking.name} has nothing to work on.`;
    return;
  }
  choosingFocus = kind;
  menuCursor = 0;
  message = '';
}

/** Opens the coin flip screen (with nothing to bet it only says so). */
function openFlip() {
  flipping = state.currency > 0 ? 'ask' : 'done';
  flipMessage = state.currency > 0 ? '' : `You have no ${theme.currency} to bet.`;
  if (flipping === 'ask') ask(`Bet all ${formatPrice(state.currency)} ${theme.currency} on the coin? Heads (a ${flipChanceText(state)} chance) doubles them, tails loses them.`, 'Flip the coin');
}

/** Up/down move the open menu's cursor over `n` rows; enter returns the chosen row, any other key -1. */
function menuKey(key: { name?: string }, n: number): number {
  if (n <= 0) return -1;
  if (key.name === 'up' || key.name === 'down') {
    menuCursor = (Math.min(menuCursor, n - 1) + (key.name === 'up' ? n - 1 : 1)) % n;
    return -1;
  }
  return key.name === 'return' || key.name === 'enter' ? Math.min(menuCursor, n - 1) : -1;
}

function handleKey(str: string | undefined, key: { name?: string; ctrl?: boolean }): void {
  if (key.ctrl && key.name === 'c') return quit();
  // A yes-or-no popup: arrows choose, enter answers as [y] or [n]; the next key answers it either way.
  if (confirmQuestion) {
    if (key.name === 'up' || key.name === 'down') {
      confirmCursor = confirmCursor === 0 ? 1 : 0;
      return draw();
    }
    if ((key.name === 'return' || key.name === 'enter') && confirmCursor >= 0) {
      str = confirmCursor === 0 ? 'y' : 'n';
      key = { name: str };
    }
    if (str === 'n') key = { name: 'n' };
    confirmQuestion = null;
  }

  // The intro: any key types out the rest of a page, then [enter] turns it.
  if (!state.introSeen) {
    if (key.name === 'q') return quit();
    if (!introTyped(introPage, Date.now() - introStart)) introStart = SKIPPED;
    else if (key.name === 'return' || key.name === 'enter') {
      if (introPage < openingRules.intro.pages.length - 1) {
        introPage++;
        introStart = Date.now();
      } else state.introSeen = true;
    }
    return draw();
  }

  // The note on top of the newspaper: closed first, then the newspaper opens.
  if (state.newspaper.length > 0 && state.newspaperNote) {
    if (key.name === 'q') return quit();
    if (key.name === 'return' || key.name === 'enter' || key.name === 'escape') state.newspaperNote = false;
    return draw();
  }
  // The newspaper: a popup until one of its monkeys is hired; any key first types out the rest of it.
  if (state.newspaper.length > 0 && !newspaperTyped(state, Date.now() - newsStart, process.stdout.columns || 80)) {
    if (key.name === 'q') return quit();
    newsStart = SKIPPED;
    return draw();
  }
  // The landlord's letter (Justin, 2026-12-02): a popup until closed.
  if (state.rent.letter) {
    if (key.name === 'q') return quit();
    if (key.name === 'return' || key.name === 'enter' || key.name === 'escape') {
      state.rent.letter = false;
      // The housewarming plant: off to the office, shown how to put it out (Justin, 2026-12-02).
      if (state.stored.furniture[rentRules.gift]) {
        openOffice();
        message = rentRules.giftHint;
        guidingPlant = true;
      }
    }
    return draw();
  }
  // Typewriter keys opening or a new key (Justin, 2026-12-04): a popup until closed.
  if (state.keyNote && !state.rent.letter && state.newspaper.length === 0) {
    if (key.name === 'q') return quit();
    if (key.name === 'return' || key.name === 'enter' || key.name === 'escape' || key.name === 'space') state.keyNote = '';
    return draw();
  }
  // The night report (Justin, 2026-12-02): nights pass at once, and morning brings the news.
  if (state.night) {
    if (key.name === 'q') return quit();
    if (key.name === 'return' || key.name === 'enter' || key.name === 'escape' || key.name === 'space') state.night = null;
    return draw();
  }
  // A tutorial tip (Justin, 2026-12-15): [enter] goes to its page, [esc] just closes it.
  const tip = currentTip();
  if (tip) {
    if (key.name === 'q') return quit();
    if (key.name === 'return' || key.name === 'enter' || key.name === 'escape' || key.name === 'space') {
      state.tip = '';
      if (tip.page && (key.name === 'return' || key.name === 'enter')) goTo(tip.page);
    }
    return draw();
  }
  // The note with the first play: closed first, then the manuscript shows.
  if (state.manuscript && state.manuscriptNote && state.newspaper.length === 0) {
    if (key.name === 'q') return quit();
    if (key.name === 'return' || key.name === 'enter' || key.name === 'escape') state.manuscriptNote = false;
    return draw();
  }
  // The manuscript: a popup until [enter]; any key first types out the rest of it.
  if (state.manuscript && state.newspaper.length === 0) {
    if (key.name === 'q') return quit();
    if (!manuscriptTyped(state, Date.now() - manuscriptStart, process.stdout.columns || 80)) manuscriptStart = SKIPPED;
    else if (key.name === 'return' || key.name === 'enter' || key.name === 'escape') {
      state.manuscript = '';
      manuscriptStart = 0;
    }
    return draw();
  }
  if (state.newspaper.length > 0) {
    const n = state.newspaper.length;
    if (key.name === 'up' || key.name === 'down') newsCursor = (Math.min(newsCursor, n - 1) + (key.name === 'up' ? n - 1 : 1)) % n;
    else if (key.name === 'q') return quit();
    const pick = key.name === 'return' || key.name === 'enter' ? Math.min(newsCursor, n - 1) : str && /^[1-9]$/.test(str) ? Number(str) - 1 : -1;
    const name = state.newspaper[pick]?.name;
    if (name && hireApplicant(state, pick)) {
      goHome();
      newsCursor = 0;
      newsStart = 0;
      menuCursor = 0;
      message = `${name} takes the desk and the typewriter.`;
    }
    return draw();
  }

  // The lab's free researcher: a popup until one of its applicants is picked.
  if (state.applicants.length > 0 && !placingRoom) {
    const n = state.applicants.length;
    let row = menuKey(key, n);
    if (row < 0 && str && /^[1-9]$/.test(str) && Number(str) <= n) row = Number(str) - 1;
    const where = viewName(state, state.applicantsFor) ? `${viewName(state, state.applicantsFor)} department` : 'new department';
    if (row >= 0 && takeApplicant(state, row)) {
      menuCursor = 0;
      message = `${monkeyName(state, state.monkeys.length - 1)} takes a desk in the ${where}.`;
    } else if (key.name === 'escape' || key.name === 'q') message = 'Pick one: the job comes free with the lab.';
    return draw();
  }

  // The letter picker: a popup until a letter is chosen (free letters can't be put off).
  if (pickingLetter) {
    const lang = letterLang;
    const open = pickerLetters(state, lang);
    const free = pickingLetter === 'free';
    const saved = () => (lang ? (state.foreignFree[lang] ?? 0) : state.freeLetters);
    if (['left', 'right', 'up', 'down'].includes(key.name ?? '')) {
      const back = key.name === 'left' || key.name === 'up';
      letterCursor = (Math.min(letterCursor, open.length - 1) + (back ? open.length - 1 : 1)) % open.length;
      return draw();
    }
    const letter = key.name === 'return' || key.name === 'enter' ? open[Math.min(letterCursor, open.length - 1)] : (str ?? '').toUpperCase();
    if (!open.includes(letter)) {
      if (free && !lang && /^[A-Z]$/.test(letter)) message = `You have ${letter} already. Choose another letter.`;
      else if (free && key.name !== 'escape') message = 'Choose a letter first, or [esc] to save it for later.';
      else if (free) {
        pickingLetter = false;
        message = `${saved() === 1 ? 'Letter' : `${saved()} letters`} saved for later: choose from the shop's Typewriters.`;
      } else {
        pickingLetter = false;
        message = '';
      }
    } else if (lang ? buyForeignLetter(state, lang, letter, free) : buyLetter(state, letter, free)) {
      const done = `You ${free ? 'took' : 'bought'} ${letter}.`;
      const canBuy = lang ? state.words >= foreignLetterCost(state, lang) : canAffordLetter(state);
      pickingLetter = pickerLetters(state, lang).length === 0 ? false : free ? (saved() > 0 ? 'free' : false) : canBuy;
      if (lang) foreignSeen[lang] = saved();
      else freeLettersSeen = state.freeLetters;
      letterCursor = 0;
      message = pickingLetter && free ? `${done} ${saved()} more to choose.` : done;
    } else {
      pickingLetter = false;
      message = 'Not enough to buy that letter.';
    }
    return draw();
  }

  // A picker on the message line: arrows move its cursor and enter picks, as if its key were pressed.
  if (!linePicker()) pickCursor = 0;
  else {
    const choices = promptChoices(linePicker());
    if (choices.length > 0 && ['up', 'down', 'left', 'right'].includes(key.name ?? '')) {
      const back = key.name === 'up' || key.name === 'left';
      pickCursor = (Math.min(pickCursor, choices.length - 1) + (back ? choices.length - 1 : 1)) % choices.length;
      return draw();
    }
    if (choices.length > 0 && (key.name === 'return' || key.name === 'enter')) {
      str = choices[Math.min(pickCursor, choices.length - 1)].key;
      key = { name: str.toLowerCase() };
    }
  }

  // The save profiles screen (Options [6]): naming a profile and confirming a delete take every key.
  if (namingProfile >= 0) {
    if (key.name === 'escape') {
      namingProfile = -1;
      message = 'Name unchanged.';
    } else if (key.name === 'return' || key.name === 'enter') {
      const i = namingProfile;
      namingProfile = -1;
      if (renameProfile(profiles, i, profileDraft)) {
        writeProfiles(basePath, profiles);
        refreshProfiles();
        message = `Profile ${i + 1} is ${profiles.names[i]} now.`;
      } else message = `Names can use letters, numbers, spaces and - ' ! ? . , (up to ${maxProfileName}).`;
    } else {
      if (key.name === 'backspace') profileDraft = profileDraft.slice(0, -1);
      else if (str && /^[A-Za-z0-9 '!?.,-]$/.test(str) && profileDraft.length < maxProfileName) profileDraft += str;
      message = profileNamePrompt();
    }
    return draw();
  }
  if (deletingProfile >= 0) {
    const i = deletingProfile;
    deletingProfile = -1;
    if (key.name === 'y') {
      const name = profiles.names[i];
      deleteProfile(basePath, profiles, i);
      writeProfiles(basePath, profiles);
      refreshProfiles();
      message = `Deleted ${name}.`;
    } else message = 'Not deleted.';
    return draw();
  }
  if (showingProfiles) {
    const row = menuKey(key, profileSlots);
    const chosen = Math.min(menuCursor, profileSlots - 1);
    if (key.name === 'escape' || key.name === 'q') {
      showingProfiles = false;
      message = '';
    } else if (str && /^[1-9]$/.test(str) && Number(str) <= profileSlots) {
      menuCursor = Number(str) - 1;
    } else if (row >= 0) {
      if (row === profiles.active) message = `You're playing ${profiles.names[row]} now.`;
      else switchProfile(row);
    } else if (str === 'n') {
      namingProfile = chosen;
      profileDraft = profiles.names[chosen];
      message = profileNamePrompt();
    } else if (str === 'c') {
      save(state, storage);
      const to = copyProfile(basePath, profiles, chosen);
      if (to >= 0) {
        writeProfiles(basePath, profiles);
        refreshProfiles();
        message = `Copied ${profiles.names[chosen]} to profile ${to + 1}.`;
      } else message = profileList[chosen]?.empty ? 'That profile is empty: nothing to copy.' : 'Every profile is in use: delete one to make room for a copy.';
    } else if (str === 'd') {
      if (chosen === profiles.active) message = "That's the game you're playing: switch to another profile to delete it.";
      else if (profileList[chosen]?.empty) message = 'That profile is already empty.';
      else {
        deletingProfile = chosen;
        ask(`Delete ${profiles.names[chosen]} for good?`, 'Delete it');
      }
    }
    return draw();
  }

  // [o] opens the office map and [backspace] goes home from any screen (Justin, 2026-10-18), except while typing,
  // confirming, or carrying something on the office map (esc puts it back first).
  const busy =
    namingMonkey >= 0 || namingProfile >= 0 || deletingProfile >= 0 || slotWordDraft !== null || confirmingReset || confirmingFire || !!pickingLetter || state.letters.length === 0 ||
    heldFurniture >= 0 || !!heldDoor || !!placingRoom || !!movingRoom;
  const onMap = showingOffice && !officeShop && !readingBook && !readingManagerBook && !officeHelp && !showingLibrary && !readingShelf && !picker;
  if (!busy && ((str === 'o' && !onMap) || key.name === 'backspace')) {
    goHome();
    if (str === 'o') openOffice();
    return draw();
  }

  // The upgrade popup: arrows choose a monkey (up and down in a department, left and right between them), enter buys and it stays open; any other key closes it.
  // The Upgrades store's popup for one department: up and down choose a monkey, enter buys its next upgrade and it stays open; any other key closes it.
  if (upgrading?.kind === 'dept') {
    const { who } = upgradeCells(state, upgrading.dept ?? '');
    const u = upgrading;
    if (key.name === 'up' || key.name === 'down') {
      if (who.length > 0) u.row = (Math.min(u.row, who.length - 1) + (key.name === 'up' ? who.length - 1 : 1)) % who.length;
    } else if (key.name === 'return' || key.name === 'enter') {
      const w = who[u.row];
      if (w) message = buyUpgrade(w.i, w.act);
    } else {
      upgrading = null;
      message = '';
    }
    return draw();
  }
  if (upgrading) {
    const { monkeys } = upgradeColumns(state, upgrading.kind);
    const u = upgrading;
    u.col = Math.min(u.col, Math.max(0, monkeys.length - 1));
    const n = monkeys[u.col]?.length ?? 0;
    if (key.name === 'up' || key.name === 'down') {
      if (n > 0) u.row = (Math.min(u.row, n - 1) + (key.name === 'up' ? n - 1 : 1)) % n;
    } else if (key.name === 'left' || key.name === 'right') {
      if (monkeys.length > 0) u.col = (u.col + (key.name === 'left' ? monkeys.length - 1 : 1)) % monkeys.length;
      u.row = Math.min(u.row, (monkeys[u.col]?.length ?? 1) - 1);
    } else if (key.name === 'return' || key.name === 'enter') {
      const i = monkeys[u.col]?.[u.row];
      if (i !== undefined) {
        if (u.kind === 'promote') {
          const why = promoteBlocker(state, i);
          const pm = state.monkeys[i];
          const staff = isStaff(pm);
          const boss = staff ? staffManager(state, pm.department) : managerOf(state, monkeyGenre(state, pm));
          const bossName = boss ? monkeyName(state, state.monkeys.indexOf(boss)) : '';
          const dept = staff ? viewName(state, pm.department) : departmentName(state, monkeyGenre(state, pm));
          if (canSwapManager(state, i) && swapManager(state, i)) {
            message = `${monkeyName(state, i)} is the ${dept} manager now; ${bossName} is back ${staff ? 'at its old job' : 'at a typewriter'}, without its upgrades.`;
            upgrading = null;
          } else if (promoteMonkey(state, i)) {
            message = `${monkeyName(state, i)} is the ${dept} manager now.`;
            upgrading = null;
          } else message = `${monkeyName(state, i)} can't be promoted: ${why}.${/office|door|desk/.test(why) ? ' See the office map ([o]).' : ''}`;
        } else if (u.kind === 'manager') message = upgradeManager(state, i) ? `${monkeyName(state, i)}'s department works harder.` : 'Not enough Bananas.';
        else message = buyTyping(i, u.kind === 'typewriter' ? 'typewriter' : 'skill') || (u.kind === 'skill' ? `${monkeyName(state, i)} types faster.` : '');
      }
    } else {
      upgrading = null;
      message = '';
    }
    return draw();
  }

  // The [tab] menu (Justin, 2026-10-21: "a popup or dropdown menu button" instead of arrows between pages; "tab opens the menu"): pick a page by number, arrows and [enter], or a click.
  if (pageMenu) {
    const pages = pagesFor(state);
    // Its last row, [0], restarts the game (Justin, 2026-11-27: moved here from [r], too easy to press by accident).
    if (key.name === 'up' || key.name === 'down') {
      pageMenuCursor = (Math.max(0, pageMenuCursor) + (key.name === 'up' ? pages.length : 1)) % (pages.length + 1);
      return draw();
    }
    pageMenu = null;
    const row = key.name === 'return' || key.name === 'enter' ? pageMenuCursor : str === '0' ? pages.length : str && /^[1-9]$/.test(str) ? Number(str) - 1 : -1;
    if (row === pages.length) {
      confirmingReset = true;
      ask('Erase all progress and start a new game?', 'Yes, erase everything');
    } else if (pages[row]) goTo(pages[row]);
    return draw();
  }
  if (!busy && key.name === 'tab') {
    keyMenu = null;
    pageMenu = currentPage() ?? 'home';
    pageMenuCursor = pagesFor(state).indexOf(pageMenu);
    return draw();
  }
  // A popup of keys: arrows and [enter] pick a row, its key does it, any other key closes it and does its own thing.
  if (keyMenu) {
    const menu = keyMenu;
    if (key.name === 'up' || key.name === 'down') {
      keyMenuCursor = (Math.max(0, keyMenuCursor) + (key.name === 'up' ? menu.keys.length - 1 : 1)) % menu.keys.length;
      return draw();
    }
    keyMenu = null;
    if (key.name === 'escape' || str === '/') return draw();
    if (key.name === 'return' || key.name === 'enter') {
      const press = keyMenuCursor >= 0 ? labelPress(menu.keys[keyMenuCursor][0]) : undefined;
      return press ? handleKey(press.str, { name: press.name }) : draw();
    }
  }
  // [/] lists every key of a page whose key row shows only the main ones (Justin, 2026-10-21).
  if (!busy && str === '/') {
    const keys = showingRoster && !showingInventory ? rosterKeys
      : showingScript && scriptShop ? shopKeys(state, 'script')
      : showingScript && !contents ? scriptKeys
      : showingOffice && officeShop ? shopKeys(state, officeShop, true)
      : shop && currentPage() === 'shop' ? shopKeys(state, shop)
      : null;
    if (keys) {
      keyMenu = { title: 'Keys', keys };
      keyMenuCursor = -1;
      return draw();
    }
  }

  // A page's tabs: [ and ] step through them, a click on one opens it.
  const page = busy ? null : currentPage();
  if (key.name?.startsWith('page:')) {
    if (page) goTo(key.name.slice('page:'.length) as Tab);
    return draw();
  }
  const tabs = page && pageTabs[page];
  if (tabs && !invHeld && (str === '[' || str === ']')) {
    const tab = currentTab()!;
    goTo(tabs[(tabs.indexOf(tab) + (str === '[' ? tabs.length - 1 : 1)) % tabs.length]);
    return draw();
  }

  // The coin flip: [?] opens its screen from anywhere (Justin: "a dedicated button that is available at any time", "make the coin flip button ?").
  if (flipping) {
    if (flipping === 'ask' && key.name === 'y') {
      const bet = state.currency;
      const won = flipCoin(state, Math.random);
      flipMessage = won
        ? `Heads! Your ${formatPrice(bet)} ${theme.currency} became ${formatPrice(state.currency)}.`
        : `Tails. ${formatPrice(bet)} ${theme.currency} gone. The monkeys keep typing.`;
      flipping = 'done';
    } else if (flipping === 'done' && str === '?') openFlip();
    else flipping = '';
    return draw();
  }
  if (readingTelegrams && str !== '?') {
    if (key.name === 'escape' || key.name === 'q' || key.name === 'return' || key.name === 'enter') readingTelegrams = false;
    return draw();
  }
  if (str === '?' && namingMonkey < 0 && slotWordDraft === null && !confirmingReset && !confirmingFire) {
    openFlip();
    return draw();
  }
  if (readingShelf) {
    const step = { up: -1, down: 1, pageup: -bookHeight(), pagedown: bookHeight(), k: -1, j: 1 }[key.name ?? ''];
    const last = Math.max(0, bookRows(state, readingShelf.id, process.stdout.columns || 0).length - bookHeight());
    if (step) readingShelf.top = Math.max(0, Math.min(last, readingShelf.top + step));
    else if (key.name === 'escape' || key.name === 'q' || key.name === 'return' || key.name === 'enter') readingShelf = null;
    return draw();
  }
  if (showingLibrary) {
    message = '';
    const galleries = libraryGalleries(state);
    const book = str === '0' ? 'bibliography' : galleries[libraryCursor]?.[Number(str) - 1];
    if (key.name === 'escape' || key.name === 'q') showingLibrary = false;
    else if (key.name === 'left' || key.name === 'up') libraryCursor = Math.max(0, libraryCursor - 1);
    else if (key.name === 'right' || key.name === 'down') libraryCursor = Math.min(galleries.length - 1, libraryCursor + 1);
    else if (book) readingShelf = { id: book, top: 0 };
    else if (str === 'b') {
      const cost = galleryCost(state);
      if (buyGallery(state)) {
        libraryCursor = state.galleries - 1;
        message = `A new gallery, No. ${state.galleries}, opens off the last one.`;
      } else message = libraryFull(state) ? `The ${library.name} is full: ${library.maxBooks} books.` : `A new gallery takes ${formatPrice(cost)} Lines.`;
    }
    return draw();
  }

  if (confirmingReset) {
    confirmingReset = false;
    if (key.name === 'y') {
      storage.clear();
      state = createInitialState();
      introPage = introStart = newsStart = manuscriptStart = 0;
      setScientific(false);
      message = 'Progress reset.';
    } else {
      message = 'Reset cancelled.';
    }
    return draw();
  }

  if (namingMonkey >= 0) {
    if (key.name === 'escape') {
      namingMonkey = -1;
      message = 'Name unchanged.';
    } else if (key.name === 'return' || key.name === 'enter') {
      const i = namingMonkey;
      namingMonkey = -1;
      message = renameMonkey(state, i, nameDraft)
        ? `Say hello to ${monkeyName(state, i)}.`
        : `Names can use letters, numbers, spaces, - and ' (up to ${maxMonkeyNameLength}).`;
    } else {
      if (key.name === 'backspace') nameDraft = nameDraft.slice(0, -1);
      else if (str && /^[A-Za-z0-9 '-]$/.test(str) && nameDraft.length < maxMonkeyNameLength) nameDraft += str;
      message = namePrompt();
    }
    return draw();
  }

  if (picker) {
    const list = pickerChoices();
    if ((key.name === 'up' || key.name === 'down') && list.length > 0) {
      pickerCursor = (Math.max(0, Math.min(pickerCursor, list.length - 1)) + (key.name === 'up' ? list.length - 1 : 1)) % list.length;
      return draw();
    }
    const at = key.name === 'return' || key.name === 'enter' ? Math.max(0, pickerCursor) : Number(str) - 1;
    const choice = str !== '0' && at >= 0 ? list[at] : undefined;
    const p = picker;
    if (key.name === 'escape' || key.name === 'q') {
      picker = null;
      message = '';
    } else if (choice !== undefined && p.kind === 'hat') {
      const m = state.monkeys[p.monkey];
      const what = choice ? itemName(state, 'storage', { kind: 'hat', key: choice }).toLowerCase() : '';
      const old = m.hat ? itemName(state, p.monkey, { kind: 'hat', key: hatKey(m.hat, m.hatColor) }).toLowerCase() : '';
      const done = choice ? moveHat(state, 'storage', choice, p.monkey) : !!m.hat && moveHat(state, p.monkey, hatKey(m.hat, m.hatColor), 'storage');
      picker = null;
      message = !choice && !old ? `${monkeyName(state, p.monkey)} wears no hat.` : !done ? "That hat can't go there." : choice ? `${monkeyName(state, p.monkey)} wears the ${what} now.${old ? ` Its ${old} is in your inventory.` : ''}` : `The ${old} is in your inventory.`;
    } else if (choice && p.kind === 'furniture' && placeStoredFurniture(state, choice, p.room)) {
      picker = null;
      const i = state.furniture.length - 1;
      const f = state.furniture[i];
      if (officeCursor) Object.assign(officeCursor, { x: f.x, y: f.y });
      heldFurniture = i;
      heldTurned = !!f.turned;
      message = `Where should the ${furnitureName(state, i)} go? [space] puts it down, [esc] leaves it here.`;
    }
    return draw();
  }

  if (choosingPost) {
    const list = postList();
    if (key.name === 'up' || key.name === 'down') {
      postCursor = (Math.min(postCursor, list.length - 1) + (key.name === 'up' ? list.length - 1 : 1)) % list.length;
      return draw();
    }
    const p = key.name === 'return' || key.name === 'enter' ? list[Math.min(postCursor, list.length - 1)] : list[Number(str) - 1];
    if (key.name === 'escape' || key.name === 'q') {
      choosingPost = null;
      message = '';
    } else if (p && str !== '0') pickPost(p);
    return draw();
  }

  if (choosingHeir && heirPicked >= 0) {
    const texts = branchTexts(state);
    const row = menuKey(key, texts.length);
    if (row >= 0) str = String(row + 1);
    const pick = str && /^[1-9]$/.test(str) ? texts[Number(str) - 1] : undefined;
    if (key.name === 'escape' || key.name === 'q' || texts.length === 0) choosingHeir = false;
    else if (pick) {
      choosingHeir = false;
      message = openBranchWith(heirPicked, pick);
    }
    if (!choosingHeir) heirPicked = -1;
    return draw();
  }

  if (choosingHeir) {
    const choices = heirChoices(state);
    const row = menuKey(key, choices.length);
    if (row >= 0) str = String(row + 1);
    const pick = str && /^[1-9]$/.test(str) ? choices[Number(str) - 1] : undefined;
    if (key.name === 'escape' || key.name === 'q' || choices.length === 0) choosingHeir = false;
    else if (pick) {
      heirPicked = pick.monkey;
      menuCursor = 0;
    }
    return draw();
  }

  if (choosingFocus) {
    const choices = focusChoices(state);
    const row = menuKey(key, choices.length);
    if (row >= 0) str = String(row + 1);
    const pick = str && /^[1-9]$/.test(str) ? choices[Number(str) - 1] : undefined;
    if (key.name === 'escape' || key.name === 'q' || choices.length === 0) choosingFocus = '';
    else if (pick && choosingFocus === 'focus') {
      setCodebreakFocus(state, pick.target);
      message = `${codebreaking.name} turns to ${focusName(pick.target)}.`;
      choosingFocus = '';
    } else if (pick) {
      message = toggleCodebreakQueued(state, pick.target)
        ? state.codebreakQueue.includes(pick.target) ? `${focusName(pick.target)} is queued.` : `${focusName(pick.target)} is out of the queue.`
        : pick.target === state.codebreakFocus ? `${codebreaking.name} is on it now.` : 'The queue is full.';
    }
    return draw();
  }

  if (hiringTemps) {
    const row = menuKey(key, state.temps.length);
    if (row >= 0) str = String(row + 1);
    const n = Number(str);
    if (key.name === 'escape' || key.name === 'q') {
      hiringTemps = false;
      message = '';
    } else if (str && /^[1-9]$/.test(str) && n <= state.temps.length) {
      choosingPost = { kind: 'temp', from: n - 1 };
      postCursor = 0;
      message = '';
    }
    return draw();
  }

  if (hiring) {
    const row = menuKey(key, state.candidates.length + 1);
    if (row >= 0) str = String(row === state.candidates.length ? 0 : row + 1);
    const n = Number(str);
    if (key.name === 'escape' || key.name === 'q') {
      hiring = false;
      message = '';
    } else if (str && /^[0-9]$/.test(str) && n <= state.candidates.length) {
      choosingPost = { kind: 'hire', from: n === 0 ? undefined : n - 1 };
      postCursor = 0;
      message = '';
    }
    return draw();
  }

  if (pickingDeptFor) {
    pickingDeptFor = '';
    const g = departmentsWithRoom(state)[Number(str) - 1];
    if (g && assignMonkey(state, g)) welcome(state.monkeys.length - 1);
    else message = 'No monkey added.';
    return draw();
  }

  // Picking menus stay open after a purchase so you can buy more; any other key closes them.

  if (giving) {
    const n = state.monkeys.length;
    let row = menuKey(key, n);
    if (row < 0 && str && /^[1-9]$/.test(str) && Number(str) <= n) row = menuCursor = Number(str) - 1;
    if (row >= 0) message = giving.kind === 'hat' ? wearHatOn(row, giving.id) : dyeHatOn(row, giving.color);
    else if (key.name === 'escape' || key.name === 'q') {
      giving = null;
      message = '';
    }
    return draw();
  }

  if (pickingDyeColor) {
    pickingDyeColor = false;
    const c = Number(str);
    if (!str || !/^[0-9]$/.test(str) || c > hatColors.length) message = 'No hat dyed.';
    else {
      const color = c === 0 ? '' : hatColors[c - 1].id;
      const wearers = state.monkeys.flatMap((m, i) => (m.hat ? [i] : []));
      if (wearers.length === 1) message = dyeHatOn(wearers[0], color);
      else {
        giving = { kind: 'dye', color };
        menuCursor = 0;
        message = '';
      }
    }
    return draw();
  }


  if (pickingDepartment) {
    pickingDepartment = false;
    const g = departmentChoices(state)[Number(str) - 1];
    message =
      g && openDepartment(state, g)
        ? `The ${departmentName(state, g)} department is open. Buy in the script ([p]) and move monkeys there with [d].`
        : 'No department opened.';
    return draw();
  }


  if (showingScript && contents) {
    message = '';
    const play = availablePlays()[scriptPlay];
    const listed = tabPlays(contentsTab);
    const size = contents === 'plays' ? listed.length : (play?.scenes.length ?? 0);
    if (key.name === 'q') return quit();
    if (str === 'c' || (key.name === 'escape' && contents === 'plays')) {
      contents = '';
    } else if (key.name === 'escape' || key.name === 'backspace' || key.name === 'left') {
      if (contents === 'scenes') {
        contents = 'plays';
        contentsCursor = Math.max(0, listed.indexOf(play!));
      }
    } else if (contents === 'plays' && contentsTab === 'mail' && str && /^[1-9]$/.test(str)) {
      // Fan mail (Justin, 2026-12-05): pick a letter to answer.
      const from = state.fanMail.pile[Number(str) - 1];
      message = from && answerFanLetter(state, Number(str) - 1) ? `${marketing.name} is writing back to ${from.name}.` : '';
    } else if (contents === 'plays' && str && '[]'.includes(str)) {
      const tabs = textsTabs(state);
      contentsTab = tabs[(tabs.indexOf(contentsTab) + (str === ']' ? 1 : tabs.length - 1)) % tabs.length];
      contentsCursor = Math.max(0, tabPlays(contentsTab).indexOf(play!));
    } else if (key.name === 'up' || key.name === 'k') {
      contentsCursor = Math.max(0, contentsCursor - 1);
    } else if (key.name === 'down' || key.name === 'j') {
      contentsCursor = Math.min(size - 1, contentsCursor + 1);
    } else if (key.name === 'pageup') {
      contentsCursor = Math.max(0, contentsCursor - shownRows.contents);
    } else if (key.name === 'pagedown') {
      contentsCursor = Math.min(size - 1, contentsCursor + shownRows.contents);
    } else if (key.name === 'return' || key.name === 'enter' || key.name === 'right') {
      if (contents === 'plays') {
        const chosen = listed[contentsCursor];
        if (!chosen) return draw(); // the Codes tab: nothing to open
        const index = availablePlays().indexOf(chosen);
        const sc = index === scriptPlay ? sceneOf(chosen, scriptCursor) : undefined;
        if (index !== scriptPlay) scriptCursor = 0;
        scriptPlay = index;
        contents = 'scenes';
        contentsCursor = Math.max(0, sc && chosen ? chosen.scenes.indexOf(sc) : 0);
      } else if (play?.scenes[contentsCursor]) {
        scriptCursor = play.scenes[contentsCursor].lines[0];
        findIndex = -1;
        contents = '';
      }
    }
    return draw();
  }

  if (showingScript && scriptShop) {
    const next = shopKey('script', str, key);
    if (!next) message = '';
    scriptShop = !!next;
    return draw();
  }

  if (showingScript) {
    message = '';
    const play = availablePlays()[scriptPlay];
    const last = (play?.lines.length ?? 1) - 1;
    const sceneKeyAt = (i: number) => (play ? `${play.lines[i].act}.${play.lines[i].scene}` : '');
    if (key.name === 'escape' || key.name === 'p') {
      showingScript = false;
    } else if (key.name === 'q') {
      return quit();
    } else if (key.name === 'up' || key.name === 'k') {
      scriptCursor = Math.max(0, scriptCursor - 1);
    } else if (key.name === 'down' || key.name === 'j') {
      scriptCursor = Math.min(last, scriptCursor + 1);
    } else if (key.name === 'pageup') {
      scriptCursor = Math.max(0, scriptCursor - shownRows.script);
    } else if (key.name === 'pagedown') {
      scriptCursor = Math.min(last, scriptCursor + shownRows.script);
    } else if (key.name === 'left' && play) {
      // Start of this scene, or of the previous one if already there.
      let i = scriptCursor;
      if (i > 0 && sceneKeyAt(i - 1) !== sceneKeyAt(i)) i--;
      while (i > 0 && sceneKeyAt(i - 1) === sceneKeyAt(i)) i--;
      scriptCursor = i;
    } else if (key.name === 'right' && play) {
      let i = scriptCursor;
      while (i < last && sceneKeyAt(i + 1) === sceneKeyAt(i)) i++;
      scriptCursor = Math.min(last, i + 1);
    } else if (key.name === 'space') {
      scriptShop = true;
      shopCursor = 0;
    } else if (key.name === 'return' || key.name === 'enter') {
      if (play && !togglePin(state, play.id, scriptCursor)) {
        message = getPlay(play.id) && sceneOf(play, scriptCursor) && state.pinned.length < maxPinnedLines
          ? 'You can only pin lines from scenes you own.'
          : `You can pin up to ${maxPinnedLines} lines. Unpin one first.`;
      }
    } else if (play && str && ',.<>'.includes(str)) {
      const to = nextOwnedScene(state, play.id, scriptCursor, ',<'.includes(str) ? -1 : 1);
      if (!to) message = 'You don\'t own any scenes yet.';
      else {
        scriptPlay = Math.max(0, availablePlays().findIndex((p) => p.id === to.play));
        scriptCursor = to.index;
        findIndex = -1;
      }
    } else if (play && str && '[]'.includes(str)) {
      const to = nextPin(state, play.id, scriptCursor, str === '[' ? -1 : 1);
      if (!to) message = 'You have no pinned lines. [enter] pins the line you are on.';
      else {
        scriptPlay = Math.max(0, availablePlays().findIndex((p) => p.id === to.play));
        scriptCursor = to.index;
        findIndex = -1;
      }
    } else if (str === 'c') {
      contents = 'plays';
      contentsTab = isForeign(play?.genre) ? 'foreign' : 'plays';
      contentsCursor = Math.max(0, tabPlays(contentsTab).indexOf(play!));
    } else if (play && str === 'w') {
      buyScriptText();
    } else if (str === 'u') {
      const n = unpinPlayerLines(state);
      message = n > 0 ? `Unpinned ${n} line${n === 1 ? '' : 's'}.` : 'You have no pinned lines of your own.';
    } else if (key.name === 'f') {
      const reachable = play ? reachableLines(state, play.id) : [];
      if (reachable.length === 0) message = 'No unwritten line is within reach yet. Buy more letters.';
      else {
        findIndex = (findIndex + 1) % reachable.length;
        scriptCursor = reachable[findIndex];
      }
    }
    return draw();
  }

  if (showingSlots) {
    message = '';
    if (slotWordDraft !== null) {
      if (key.name === 'escape') {
        slotWordDraft = null;
      } else if (key.name === 'return' || key.name === 'enter') {
        const word = slotWordDraft;
        slotWordDraft = null;
        if (!setSlotWord(state, selectedSlot, word)) {
          message = `${word || 'That'} isn't a word you can spell with your letters.`;
        }
      } else if (key.name === 'backspace') {
        slotWordDraft = slotWordDraft.slice(0, -1);
      } else if (str && /^\p{L}$/u.test(str)) {
        slotWordDraft += textToWords(str).join(''); // Greek too, without its accents
      }
      return draw();
    }
    if (key.name === 'escape' || key.name === 'q') {
      showingSlots = false;
    } else if (str && '<>,.'.includes(str)) {
      const n = Math.max(1, departmentGenres(state).length);
      slotDept = (slotDept + ('<,'.includes(str) ? n - 1 : 1)) % n;
      selectedSlot = departmentSlots(state, departmentGenres(state)[slotDept])[0] ?? -1;
    } else if (str && /^[1-9]$/.test(str)) {
      const i = departmentSlots(state, departmentGenres(state)[slotDept])[Number(str) - 1];
      if (i !== undefined) selectedSlot = i;
    } else if (key.name === 'up' || key.name === 'down') {
      const mine = departmentSlots(state, departmentGenres(state)[slotDept]);
      const at = mine.indexOf(selectedSlot) + (key.name === 'up' ? -1 : 1);
      if (mine.length > 0) selectedSlot = mine[Math.max(0, Math.min(mine.length - 1, at))];
    }
    // Managers set their slots (Justin, 2026-12-02): this page only shows them.
    return draw();
  }

  if (showingCompany) {
    const rows = companyRows(state);
    const row = menuKey(key, rows.length);
    if (key.name === 'escape' || key.name === 'q' || key.name === 'backspace') showingCompany = false;
    else if (row >= 0) message = companyAct(rows[row].act);
    return draw();
  }

  if (showingOptions) {
    const row = menuKey(key, 7);
    if (row >= 0) str = String(row + 1);
    if (key.name === 'escape' || key.name === 'q' || str === 'c') showingOptions = false;
    else if (str === '6') openProfiles();
    else if (str === '1') state.settings.autoPlaceFurniture = !state.settings.autoPlaceFurniture;
    else if (str === '2') state.settings.lightBackground = !state.settings.lightBackground;
    else if (str === '3') setScientific((state.settings.scientific = !state.settings.scientific));
    else if (str === '4') state.settings.screenAtTop = !state.settings.screenAtTop;
    else if (str === '5') state.settings.mouse = !state.settings.mouse;
    else if (str === '7') state.settings.tips = !state.settings.tips;
    return draw();
  }

  // The lights are off (unpaid rent): the office map is dark and does nothing but go back.
  if (showingOffice && lightsOff(state)) {
    if (key.name === 'escape' || key.name === 'q' || key.name === 'backspace' || str === 'o') showingOffice = false;
    return draw();
  }

  if (showingOffice && readingBook) {
    if (key.name === 'escape' || key.name === 'q' || str === 'b' || str === 'o') readingBook = false;
    return draw();
  }

  if (showingOffice && readingManagerBook) {
    if (key.name === 'escape' || key.name === 'q' || str === 'e' || str === 'o') readingManagerBook = false;
    return draw();
  }

  if (showingOffice && officeHelp) {
    if (key.name === 'escape' || key.name === 'q' || str === '/' || str === 'o') officeHelp = false;
    return draw();
  }

  if (showingOffice && officeShop) {
    const next = shopKey(officeShop, str, key);
    if (next !== officeShop) message = '';
    if (showingOffice && officeShop) officeShop = next; // buying with auto-place off closes the shop to place the piece
    if (next) lastOfficeStore = next;
    return draw();
  }

  if (showingOffice && officeCursor && officeLegend !== null) {
    // The legend has the keys while it's open: arrows choose an item (two columns, row by row), [l] or esc closes it.
    const n = legendSize(state);
    const move: Record<string, number> = { up: -2, down: 2, left: -1, right: 1 };
    if (key.name === 'escape' || key.name === 'q' || str === 'l') officeLegend = null;
    else if (move[key.name ?? ''] !== undefined) {
      const next = officeLegend + move[key.name!];
      if (next >= 0 && next < n) officeLegend = next;
    }
    return draw();
  }

  if (showingOffice && officeCursor) {
    message = '';
    if (guidingPlant && state.stored.furniture[rentRules.gift]) message = rentRules.giftHint;
    else guidingPlant = false;
    const c = officeCursor;
    const here = roomAt(state, c.x, c.y);
    if (offeredBook >= 0) {
      const piece = offeredBook;
      offeredBook = -1;
      bookMenu = '';
      const shelved = libraryBooks(state)[Number(str) - 1];
      if (str === 'y' && readFengShuiBook(state, piece)) readingBook = true;
      else if (str === 'y' && readManagerBook(state, piece)) readingManagerBook = true;
      else if (shelved?.id === 'fengshui') readingBook = true;
      else if (shelved?.id === 'manager') readingManagerBook = true;
      else if (str === 'y' || !shelved) message = 'You leave the books where they are, for now.';
      return draw();
    }
    if (str === 'i' && !officeGrowing && heldFurniture < 0 && here?.kind === 'library') {
      showingLibrary = true;
      libraryCursor = 0;
      return draw();
    }
    if (str === 'i' && !officeGrowing) {
      const here = roomAt(state, c.x, c.y);
      const spot = heldFurniture >= 0 ? heldFurniture : here ? cellAt(state, here.id, c.x, c.y) : null;
      const first = Object.keys(state.safes).length === 0;
      const found = typeof spot === 'number' && findSafe(state, spot, Math.random);
      const seen = inspectSquare(state, c.x, c.y, heldFurniture);
      message = found && first ? `${seen.text}  You can open a ${codebreaking.name} Department now (office map, [n]).` : seen.text;
      offeredBook = seen.book;
      bookMenu = seen.choices?.length ? `Read which book? ${seen.choices.join('   ')}` : '';
      return draw();
    }
    if (sellingRoom) {
      const room = state.office.find((r) => r.id === sellingRoom);
      const refund = roomRefund(state, sellingRoom);
      const name = room ? roomName(state, room) : 'room';
      if (str === 'y' && sellRoom(state, sellingRoom)) message = `Sold the ${name} for ${formatPrice(refund)} Sentences. Its furniture is in your inventory ([i]).`;
      else message = `The ${name} stays.`;
      sellingRoom = '';
      return draw();
    }
    if (placingRoom || movingRoom) {
      const step: Record<string, [number, number]> = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
      const move = step[key.name ?? ''];
      if (move) {
        if (placingRoom) placingRoom.at = [placingRoom.at[0] + move[0], placingRoom.at[1] + move[1]];
        else if (movingRoom) Object.assign(movingRoom, { dx: movingRoom.dx + move[0], dy: movingRoom.dy + move[1] });
        message = roomSpotPrompt();
      } else if (key.name === 'escape' || key.name === 'q') {
        message = placingRoom ? 'No room bought.' : 'The room stays where it was.';
        placingRoom = movingRoom = null;
      } else if (key.name === 'return' || key.name === 'enter' || key.name === 'space') {
        if (placingRoom) {
          const { kind, genre, at } = placingRoom;
          if (!roomSpotOk()) message = roomSpotPrompt();
          else if (state.sentences < roomCost(state, kind)) {
            placingRoom = null;
            message = noSentences;
          } else if (state.currency < roomHireCost(state, kind, genre)) {
            placingRoom = null;
            message = `Not enough ${theme.currency}: a new department's room costs its first monkey too.`;
          } else if (buyRoom(state, kind, genre, at)) {
            placingRoom = null;
            const room = state.office[state.office.length - 1];
            Object.assign(c, { x: room.cells[0][0], y: room.cells[0][1] });
            message = newRoomMessage(room);
          } else {
            placingRoom = null;
            message = 'No room bought.';
          }
        } else if (movingRoom) {
          const { id, dx, dy } = movingRoom;
          if (dx === 0 && dy === 0) {
            movingRoom = null;
            message = 'The room stays where it was.';
          } else if (moveRoomBy(state, id, dx, dy)) {
            movingRoom = null;
            const room = state.office.find((r) => r.id === id)!;
            Object.assign(c, { x: c.x + dx, y: c.y + dy });
            message = `The ${roomName(state, room)} moved, with everything in it.`;
          } else message = roomSpotPrompt();
        }
      } else message = roomSpotPrompt();
      return draw();
    }
    if (buyingRoom) {
      const which = buyingRoom;
      buyingRoom = '';
      const choice = roomChoices(which)[Number(str) - 1];
      if ((str !== 'b' || which !== 'room') && !choice) message = which === 'room' ? 'No room bought.' : 'No department opened.';
      else if (state.sentences < roomCost(state, choice?.kind ?? 'break')) message = noSentences;
      else if (state.currency < roomHireCost(state, choice?.kind ?? 'break', choice?.genre)) message = `Not enough ${theme.currency}: a new department's room costs its first monkey too.`;
      else {
        const kind = choice?.kind ?? 'break';
        placingRoom = { kind, genre: choice?.genre, at: suggestRoomSpot(state, kind, choice?.genre ?? '') };
        message = roomSpotPrompt();
      }
      return draw();
    }
    // The cursor roams the office and one square around it.
    const b = officeBounds(state);
    const holding = heldFurniture >= 0 || !!heldDoor;
    if (key.name === 'escape' || key.name === 'q' || str === 'o') {
      if (officeGrowing) officeGrowing = '';
      else if (heldFurniture >= 0) {
        // It stays where it was, turned the way it was.
        const f = state.furniture[heldFurniture];
        if (heldTurned) f.turned = true;
        else delete f.turned;
        heldFurniture = -1;
      } else if (heldDoor) {
        state.doors.push(heldDoor.from);
        heldDoor = null;
      } else showingOffice = false;
    } else if (key.name === 'up') c.y = Math.max(b.minY - 1, c.y - 1);
    else if (key.name === 'down') c.y = Math.min(b.maxY + 1, c.y + 1);
    else if (key.name === 'left') c.x = Math.max(b.minX - 1, c.x - 1);
    else if (key.name === 'right') c.x = Math.min(b.maxX + 1, c.x + 1);
    else if (str && '<>,.'.includes(str) && !officeGrowing) {
      const rooms = state.office;
      const next = rooms[(rooms.indexOf(here!) + ('<,'.includes(str) ? rooms.length - 1 : 1)) % rooms.length];
      const [x, y] = [...next.cells].sort((p, q) => p[1] - q[1] || p[0] - q[0])[0];
      Object.assign(c, { x, y });
    } else if (str === 'r' && heldFurniture >= 0) {
      if (!rotateFurniture(state, heldFurniture)) message = 'Only pieces bigger than one square turn.';
    } else if (str === 'r' && heldDoor) {
      const turn: Record<Side, Side> = { n: 'e', e: 's', s: 'w', w: 'n' };
      heldDoor.side = turn[heldDoor.side];
    } else if (str === 'x' && !holding) {
      if (officeGrowing) officeGrowing = '';
      else if (here && roomFull(here) && !here.bought) message = `The ${roomName(state, here)} is as big as it can get (${roomMaxSize(here)} squares).`;
      else if (here) officeGrowing = here.id;
      else message = 'Put the cursor in the room you want to grow.';
    } else if (str === 'd' && !holding && !officeGrowing) {
      if (!cycleDoor(state, c.x, c.y)) message = here ? 'Doors go in walls onto a hallway or another room.' : 'Doors go on the edge of a room.';
    } else if (str === 'w' && !holding && !officeGrowing) {
      if (!cycleWindow(state, c.x, c.y)) message = here ? 'Windows go in walls that face outside: no hallway or room beyond.' : 'Windows go in the walls of a room.';
    } else if (str === 'b' && !holding && !officeGrowing) {
      if (state.fengShuiBook) readingBook = true;
      else message = 'You have no feng shui book. Perhaps one is hidden somewhere: inspect things with [i].';
    } else if (str === 'e' && !holding && !officeGrowing && state.managerBook) {
      readingManagerBook = true;
    } else if (str === '/' && !holding && !officeGrowing) {
      officeHelp = true;
    } else if (str === 'l' && !holding && !officeGrowing) {
      officeLegend = 0;
    } else if (str === 'p' && !holding && !officeGrowing) {
      if (!here) message = 'Put the cursor in the room the furniture is for.';
      else {
        picker = { kind: 'furniture', room: here.id };
        pickerCursor = -1;
      }
    } else if (str === 'f' && !holding && !officeGrowing) {
      officeShop = lastOfficeStore;
      shopCursor = 0;
    } else if (str === 'v' && officeGrowing) {
      const room = state.office.find((r) => r.id === officeGrowing);
      const refund = squareRefund(state);
      const pieces = state.furniture.length;
      const why = !room || here !== room ? 'Put the cursor on a square of the room you are growing to sell it.' : sellSquareBlocker(state, room.id, c.x, c.y);
      if (why) message = why;
      else if (sellSquare(state, room!.id, c.x, c.y)) message = `Sold the square for ${formatPrice(refund)} Sentences.${state.furniture.length < pieces ? ' What stood on it is in your inventory ([i]).' : ''}`;
    } else if ((str === 's' || str === 'v') && !holding && !officeGrowing) {
      const here = roomAt(state, c.x, c.y);
      const spot = here ? cellAt(state, here.id, c.x, c.y) : null;
      if (typeof spot !== 'number' && str === 'v' && here) {
        const why = sellRoomBlocker(state, here.id);
        if (why) message = why;
        else {
          sellingRoom = here.id;
          ask(`Sell the ${roomName(state, here)} for ${formatPrice(roomRefund(state, here.id))} Sentences? Its furniture goes to your inventory.`, 'Sell it');
        }
      } else if (typeof spot !== 'number') message = 'No furniture there.';
      else if (!canRemoveFurniture(state, spot)) message = 'Desks stay: monkeys work at them.';
      else {
        const name = furnitureName(state, spot);
        const value = sellValue(furnitureKinds.find((k) => k.id === state.furniture[spot].kind)?.cost ?? 0);
        if (str === 's' && storeFurniture(state, spot)) message = `The ${name} is in your inventory ([i]).`;
        else if (str === 'v' && sellFurniture(state, spot)) message = `Sold the ${name} for ${formatPrice(value)} Sentences.`;
      }
    } else if (str === 'm' && !holding && !officeGrowing) {
      if (!here) message = 'Move the cursor onto a room to move it.';
      else {
        movingRoom = { id: here.id, dx: 0, dy: 0 };
        message = roomSpotPrompt();
      }
    } else if (str === 'h' && !holding && !officeGrowing) {
      if (!toggleHall(state, c.x, c.y)) message = 'That square is part of a room. Hallways go outside rooms.';
    } else if ((str === 'r' || str === 'n') && !officeGrowing) {
      const which = str === 'r' ? 'room' : 'department';
      const withHire = (c: { kind: RoomKind; genre?: Genre }) => (roomHireCost(state, c.kind, c.genre) > 0 ? `, with its first monkey (+${formatPrice(roomHireCost(state, c.kind, c.genre))} ${theme.currency})` : '');
      const name = (c: { kind: RoomKind; genre?: Genre }) => (c.kind === 'annex' ? `the ${hr.annexName}, for temps` : c.kind === 'accounting' ? `the ${accounting.name} Department` : c.kind === 'records' ? `the ${records.name} Department` : c.kind === 'library' ? 'a library for your books' : c.kind === 'codebreaking' ? `the ${codebreaking.name} Department` : c.kind === 'marketing' ? `the ${marketing.name} Department` : c.kind === 'hr' ? `the ${hr.name} Department` : c.kind === 'lab' ? `the ${research.name} lab` : c.kind === 'office' ? `the ${departmentName(state, c.genre!)} Office, for its manager` : `the ${departmentName(state, c.genre!)} Department`);
      const choices = roomChoices(which).map((c, i) => `[${i + 1}] ${name(c)}${withHire(c)}`);
      if (which === 'department' && choices.length === 0) message = 'No department is ready to open. New ones come with more monkeys and from R&D projects.';
      else {
        buyingRoom = which;
        message =
          which === 'room'
            ? `Build a room (${formatPrice(roomCost(state))} Sentences): ${[...choices, '[b] a break room for furniture'].join('   ')}   (any other key cancels)`
            : `Open a department (its room: ${formatPrice(roomCost(state))} Sentences): ${choices.join('   ')}   (any other key cancels)`;
      }
    } else if (key.name === 'return' || key.name === 'enter' || key.name === 'space') {
      // Space (or enter) picks up and puts down: furniture first, else a door in the square's walls.
      if (officeGrowing) {
        const room = state.office.find((r) => r.id === officeGrowing);
        if (room && roomFull(room)) message = `The ${roomName(state, room)} is as big as it can get (${roomMaxSize(room)} squares).`;
        else if (here) message = 'That square is already part of a room. Choose a +.';
        else if (state.sentences < squareCost(state)) message = noSentences;
        else if (!room || !expandRoom(state, room.id, [c.x, c.y])) message = 'Rooms grow onto empty squares next to them, not touching another room. Choose a +.';
      } else if (heldFurniture >= 0) {
        const f = state.furniture[heldFurniture];
        const under = here ? cellAt(state, here.id, c.x, c.y) : null;
        if (typeof under === 'number' && under !== heldFurniture) {
          // Put down on another piece: the two swap places, if both fit.
          const other = furnitureName(state, under);
          if (swapFurniture(state, heldFurniture, under)) {
            message = `Swapped the ${furnitureName(state, heldFurniture)} and the ${other}.`;
            heldFurniture = -1;
          } else message = `Not enough space to swap the ${furnitureName(state, heldFurniture)} and the ${other}.`;
        } else if (here && moveFurniture(state, heldFurniture, here.id, c.x, c.y)) heldFurniture = -1;
        else if (!here) message = 'Furniture goes inside a room.';
        else if (f.kind === desk.id && f.room !== here.id) message = "Desks stay in their department's room.";
        else if (!allowedIn(state, f.kind, here.id))
          message = `The ${furnitureName(state, heldFurniture)} only goes in ${(furnitureKinds.find((k) => k.id === f.kind)?.rooms ?? []).map((r) => ({ department: "departments' rooms", break: 'break rooms', office: "managers' offices" })[r as string] ?? r).join(' or ')}.`;
        else message = `It doesn't fit there: every square it takes must be free floor in one room.${pieceSize(f.kind).join() === '1,1' ? '' : ' [r] turns it.'}`;
      } else if (heldDoor) {
        if (placeDoor(state, c.x, c.y, heldDoor.side)) heldDoor = null;
        else message = here ? `No door fits the ${sideName[heldDoor.side]} wall here: it needs a hallway or another room behind it. [r] tries the next wall.` : 'Doors go in the walls of a room.';
      } else {
        const spot = here ? cellAt(state, here.id, c.x, c.y) : null;
        const door = typeof spot === 'number' || !here ? undefined : takeDoor(state, c.x, c.y);
        if (typeof spot === 'number') {
          heldFurniture = spot;
          heldTurned = !!state.furniture[spot].turned;
          // A bigger piece is held by its top left square.
          Object.assign(c, { x: state.furniture[spot].x, y: state.furniture[spot].y });
        } else if (door) heldDoor = { from: door, side: door.side };
        else message = !here ? 'Nothing to pick up there.' : 'No furniture or door there. [f] buys furniture; [d] adds a door.';
      }
    }
    return draw();
  }

  if (showingInventory) {
    message = '';
    const rows = inventoryRows(state);
    invRow = Math.max(0, Math.min(invRow, rows.length - 1));
    const here = rows[invRow];
    const name = (who: Holder) => (typeof who === 'number' ? monkeyName(state, who) : 'your inventory');
    if (key.name === 'escape' || key.name === 'q' || (str === 'i' && !invHeld)) {
      if (invHeld) invHeld = null;
      else showingInventory = false;
    } else if (key.name === 'up' || key.name === 'down') {
      invRow = (invRow + (key.name === 'up' ? rows.length - 1 : 1)) % rows.length;
      invCol = Math.max(0, Math.min(invCol, rows[invRow].items.length - 1));
    } else if ((key.name === 'left' || key.name === 'right') && here.items.length > 0) {
      invCol = (invCol + (key.name === 'left' ? here.items.length - 1 : 1)) % here.items.length;
    } else if (key.name === 'return' || key.name === 'enter' || key.name === 'space') {
      const item = here.items[invCol];
      if (!invHeld && typeof here.who === 'number' && (item?.kind === 'hat' || item?.kind === 'nohat')) {
        picker = { kind: 'hat', monkey: here.who };
        pickerCursor = -1;
      } else if (!invHeld) {
        if (!item || item.kind === 'nohat') message = 'Nothing there to pick up.';
        else if (item.kind === 'furniture') {
          // Furniture goes back in the office: the map opens with it in hand.
          const kind = item.id;
          if (!furnitureSpot(state, kind)) message = `No room for it: it needs ${pieceSize(kind).join(' x ')} free squares in a room it fits. Make space or grow a room on the office map.`;
          else if (placeStoredFurniture(state, kind)) {
            showingInventory = false;
            openOffice();
            const i = state.furniture.length - 1;
            const f = state.furniture[i];
            officeCursor = { x: f.x, y: f.y };
            heldFurniture = i;
            message = `Where should the ${furnitureName(state, i)} go? [esc] leaves it here.`;
          }
        } else invHeld = { who: here.who, item };
      } else if (invHeld.who === here.who) invHeld = null; // put back where it was
      else if (invHeld.item.kind === 'hat') {
        const what = itemName(state, invHeld.who, invHeld.item).toLowerCase();
        const to = here.who === 'furniture' ? 'storage' : here.who;
        if (moveHat(state, invHeld.who as number | 'storage', invHeld.item.key, to)) {
          message = to === 'storage' ? `The ${what} is in your inventory.` : `${name(to)} wears the ${what} now.`;
          invHeld = null;
          invCol = Math.max(0, Math.min(invCol, inventoryRows(state)[invRow].items.length - 1));
        } else message = `That hat can't go there.`;
      }
    }
    return draw();
  }

  if (showingRoster) {
    const order = rosterOrder(state);
    const i = order[rosterCursor];
    const firing = confirmingFire;
    confirmingFire = false;
    message = '';
    if (firing) {
      if (key.name === 'y' && i !== undefined) {
        const name = monkeyName(state, i);
        if (fireMonkey(state, i)) {
          message = `${name} has left the office.`;
          rosterCursor = Math.max(0, Math.min(rosterCursor, rosterOrder(state).length - 1));
        }
      } else message = 'Nobody was fired.';
    } else if (key.name === 'escape' || key.name === 'q' || str === 'm') showingRoster = false;
    else if (str === 'f' && i !== undefined) {
      const blocked = fireBlocker(state, i);
      if (blocked) message = `You can't fire ${monkeyName(state, i)}: ${blocked}.`;
      else {
        confirmingFire = true;
        ask(`Fire ${monkeyName(state, i)}? It leaves for good; its hat goes into your inventory.`, 'Fire it');
      }
    } else if (str === 'h' && i !== undefined) {
      picker = { kind: 'hat', monkey: i };
      pickerCursor = -1;
    } else if (str === 'v' && i !== undefined) {
      const hat = hats.find((h) => h.id === state.monkeys[i].hat);
      if (!hat) message = `${monkeyName(state, i)} wears no hat to sell.`;
      else if (sellHat(state, i)) message = `Sold the ${hat.name.toLowerCase()} for ${formatPrice(sellValue(hat.cost))} Sentences.`;
    }
    else if (key.name === 'up') rosterCursor = Math.max(0, rosterCursor - 1);
    else if (key.name === 'down') rosterCursor = Math.min(order.length - 1, rosterCursor + 1);
    else if (str === 'n' && order[rosterCursor] !== undefined) startNaming(order[rosterCursor]);
    else if (str === 'd' && i !== undefined) startMove(i);
    else if (str === 's' && i !== undefined && rosterActionsFor(state.monkeys[i], state).some(([k]) => k === 's')) {
      if (switchShift(state, i)) message = `${monkeyName(state, i)} is on the ${shiftName(state.monkeys[i]).toLowerCase()} now.`;
    } else if ((key.name === 'return' || key.name === 'enter') && i !== undefined) {
      keyMenu = { title: monkeyName(state, i), keys: rosterActionsFor(state.monkeys[i], state) };
      keyMenuCursor = 0;
    }
    return draw();
  }

  if (showingStats || showingDictionary || showingAchievements) {
    const maxRow = Math.max(0, Math.ceil(dictionaryWords(state).length / dictionaryColumns) - shownRows.dictionary);
    const turnTo = (page: 't' | 'w' | 'a') => {
      showingStats = page === 't';
      showingDictionary = page === 'w';
      showingAchievements = page === 'a';
    };
    if (key.name === 'escape' || key.name === 'q') {
      showingStats = showingDictionary = showingAchievements = false;
    } else if (!showingDictionary && (str === 't' || str === 'w' || str === 'a')) {
      turnTo(str);
    } else if (showingDictionary && str === 't') {
      turnTo(str);
    } else if (showingAchievements && (key.name === 'up' || key.name === 'down')) {
      const last = Math.max(0, achievements.length - shownRows.achievements);
      achievementRow = Math.max(0, Math.min(last, achievementRow + (key.name === 'up' ? -1 : 1)));
    } else if (showingDictionary && key.name === 'up') {
      dictionaryRow = Math.max(0, Math.min(dictionaryRow, maxRow) - 1);
    } else if (showingDictionary && key.name === 'down') {
      dictionaryRow = Math.min(maxRow, dictionaryRow + 1);
    } else if (showingDictionary && key.name === 'pageup') {
      dictionaryRow = Math.max(0, Math.min(dictionaryRow, maxRow) - shownRows.dictionary);
    } else if (showingDictionary && key.name === 'pagedown') {
      dictionaryRow = Math.min(maxRow, dictionaryRow + shownRows.dictionary);
    } else if (showingDictionary && str && /^[a-z]$/i.test(str)) {
      dictionaryRow = Math.min(maxRow, dictionaryRowFor(state, str));
    }
    return draw();
  }

  if (showingDev) {
    message = '';
    const row = menuKey(key, devTools.length);
    if (row >= 0) str = String(row + 1);
    const tool = str && /^[1-9]$/.test(str) ? devTools[Number(str) - 1] : undefined;
    if (key.name === 'escape' || str === '`' || key.name === 'q') showingDev = false;
    else if (tool) {
      tool.apply(state);
      message = `Done: ${tool.label}.`;
    }
    return draw();
  }

  if (showingHelp) {
    if (key.name === 'escape' || key.name === 'q' || str === '/') showingHelp = false;
    return draw();
  }

  if (showingKeys) {
    message = '';
    if (key.name === 'escape' || key.name === 'q') showingKeys = false;
    return draw();
  }

  message = '';
  // The opening screens' choices: arrows and enter, or their keys.
  const opening = playerTyping(state) ? 0 : starterGenre(state) ? starterPlays(state).length : state.letters.length === 0 ? startingLetters.length : 0;
  if (opening > 0) {
    const row = menuKey(key, opening);
    if (row >= 0) {
      str = state.owned.length > 0 && !starterGenre(state) ? startingLetters[row].toLowerCase() : String(row + 1);
      menuCursor = 0;
    }
  }
  if (key.name === 'q') {
    return quit();
  } else if (opening > 0 && str === 'p') {
    // The opening screens reach the save profiles too, so a new game can switch back.
    showingOptions = true;
    openProfiles();
  } else if (starterGenre(state)) {
    const pick = starterPlays(state)[Number(str) - 1];
    if (pick) {
      chooseStarterPlay(state, pick.id);
      scriptPlay = Math.max(0, availablePlays().indexOf(pick));
      scriptCursor = 0;
    }
  } else if (state.letters.length === 0) {
    if (str) chooseFirstLetter(state, str);
  } else if (str && '<>,.'.includes(str) && homeViews(state).length > 1) {
    // < and > (or , and .) step through the departments (Justin, 2026-10-21), the shop open or not (2026-11-27).
    const views = homeViews(state);
    state.settings.homeDepartment = views[(views.indexOf(homeView(state)!) + ('<,'.includes(str) ? views.length - 1 : 1)) % views.length];
    homeCursor = 0;
  } else if (shop && isShopKey(str, key)) {
    const next = shopKey(shop, str, key);
    if (next !== shop) message = '';
    shop = next;
    if (next && next !== 'research') lastStore = next;
  } else if (key.name === 'up' || key.name === 'down') {
    const n = Math.min(maxMonkeyLines, homeMonkeys(state).length);
    if (n > 0) homeCursor = (Math.min(homeCursor, n - 1) + (key.name === 'up' ? n - 1 : 1)) % n;
  } else if (key.name === 'return' || key.name === 'enter') {
    const i = homeChosen(state, homeCursor);
    if (i >= 0) {
      showingRoster = true;
      rosterCursor = Math.max(0, rosterOrder(state).indexOf(i));
    }
  } else if (str === 'f' && homeView(state) === codebreaking.id) {
    openFocus('focus');
  } else if (str === 'u' && homeView(state) === codebreaking.id) {
    if (codebreakQueueSize(state) > 0) openFocus('queue');
    else message = `${codebreaking.name}'s manager keeps a queue: promote one first.`;
  } else if (str === 'h' && playerTyping(state)) {
    playerPress(state);
  } else if (str === 'h') {
    const chosen = homeChosen(state, homeCursor);
    const i = poke(state, chosen);
    message = i >= 0 ? `You pet ${monkeyName(state, i)}. <3` : `${monkeyName(state, chosen)} is busy. Only typing monkeys want petting.`;
  } else if (key.name === 'space') {
    shop = lastStore;
    shopCursor = 0;
  } else if (str === 'd') {
    if (state.monkeys.length > 0) startMove(homeChosen(state, homeCursor));
  } else if (str === 'n') {
    startNaming(homeChosen(state, homeCursor));
  } else if (key.name === 'p') {
    openScript();
  } else if (str === '`') {
    showingDev = true;
    menuCursor = 0;
  } else if (str === 'o') {
    openOffice();
  } else if (str === 'c') {
    showingOptions = true;
    menuCursor = 0;
  } else if (str === '/') {
    showingHelp = true;
  } else if (str === 'i') {
    showingInventory = true;
    invHeld = null;
  } else if (str === 'm') {
    showingRoster = true;
  } else if (str === 't') {
    showingStats = true;
  } else if (str === 'a') {
    showingAchievements = true;
  } else if (str === 'w') {
    showingDictionary = true;
    dictionaryRow = 0;
  } else if (key.name === 's') {
    save(state, storage);
    message = `Saved to ${savePath}.`;
  }
  draw();
}

if (!process.stdin.isTTY) {
  console.error('The game needs an interactive terminal. Run it with `npm start`.');
  process.exit(1);
}

// Keys reach handleKey through a stream with the mouse's escape sequences taken out;
// each click or wheel turn becomes the key press it stands for.
const keys = createKeyStream(pressKey);
process.stdin.setRawMode(true);
process.stdin.on('data', (chunk: Buffer) => {
  const background = terminalBackground(chunk.toString('utf8'));
  if (background.light !== undefined) {
    lightTerminal = background.light;
    draw();
  }
  const { events, rest } = parseMouse(background.rest);
  if (rest) keys.write(rest);
  if (!state.settings.mouse) return;
  for (const e of events) onMouse(e);
});
process.stdout.write('\x1b[?25l'); // hide cursor
process.stdout.write(askBackground); // a light terminal gets a light highlight even with the Light background option off
showCursors(false);

let last = Date.now();
setInterval(() => {
  const now = Date.now();
  const temps = tempsNow();
  const telegrams = state.telegrams.length;
  const read = state.telegrams.filter((t) => t.read).length;
  const greek = state.departments.includes('greek');
  state.stats.secondsOpen += (now - last) / 1000;
  // Nothing happens while the intro is on screen.
  if (state.introSeen) {
    tick(state, (now - last) / 1000);
    runBranchManager(state, (now - last) / 1000);
    advanceBranches(state, now);
  }
  message = tempsGone(temps) || message;
  if (state.telegrams.length > telegrams) message = 'A knock at the door: a telegram, with no explanation. Read it in the Staff store.';
  else if (state.telegrams.filter((t) => t.read).length > read) message = `The Bombe found the key: the telegram is read (Staff store).`;
  if (!greek && state.departments.includes('greek')) message = 'The scroll is in Greek! A Greek department can type it out and translate it: open it on the office map ([o], [n]).';
  last = now;
  draw();
}, FRAME_MS);

setInterval(() => save(state, storage), AUTOSAVE_MS);
// Story text types out faster than the screen's usual redraw.
setInterval(() => {
  if (typingOut()) draw();
}, openingRules.msPerLetter);
process.on('SIGTERM', quit);
// A resized window gets the new size at once, not at the next frame.
process.stdout.on('resize', draw);
draw();
