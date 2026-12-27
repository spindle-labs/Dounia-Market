import type { ComponentType } from 'react'
import {
  AirplaneIcon,
  AppleFruitIcon,
  ArchiveBoxIcon,
  ArrowDownIcon,
  ArrowExternalIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  BackpackIcon,
  BanknoteCashIcon,
  BarcodeIcon,
  BellNotificationsIcon,
  BellOffIcon,
  BoltQuickActionIcon,
  BookmarkIcon,
  CameraMediaIcon,
  CarIcon,
  CartIcon,
  CheckDoubleIcon,
  CheckIcon as PictarelCheckIcon,
  ChevronDownIcon as PictarelChevronDownIcon,
  ChevronLeftIcon as PictarelChevronLeftIcon,
  ChevronRightIcon as PictarelChevronRightIcon,
  ChevronSortIcon,
  ChevronUpIcon as PictarelChevronUpIcon,
  ClockTimeIcon,
  CommentAddIcon,
  CloseXIcon,
  CloudOfflineIcon,
  CompassIcon,
  ContractSignIcon,
  CopyIcon,
  CpuIcon,
  CreditCardIcon,
  DashboardHomeIcon,
  DeleteTrashIcon,
  DocumentFileIcon,
  DragHandleIcon,
  DumbbellIcon,
  EditPencilIcon,
  EyeHideIcon,
  EyeShowIcon,
  FileAddIcon,
  FilterIcon,
  FeePercentIcon,
  FilterResetIcon,
  FlagReportIcon,
  GlobeLanguageIcon,
  GridViewIcon,
  HeartOrganIcon,
  HomeIcon,
  ImageIcon,
  JournalHistoryIcon,
  KeyEscrowIcon,
  LaptopIcon,
  LaunchRocketIcon,
  LoadingSpinnerIcon,
  LocationPinIcon,
  LockIcon,
  LogoutIcon,
  MailEnvelopeIcon,
  MenuListIcon,
  MerchantStoreIcon,
  MinusRemoveIcon,
  MobileMoneyIcon,
  MoreOverflowIcon,
  OrganizationBuildingIcon,
  PasswordPinIcon,
  PhoneIcon,
  PlusAddIcon,
  PriceTagIcon,
  PrintIcon,
  RadioChoiceIcon,
  RefreshSyncCcwIcon,
  RefreshSyncIcon,
  ReviewScaleIcon,
  SaveIcon,
  SearchIcon as PictarelSearchIcon,
  SeedlingIcon,
  SendDispatchIcon,
  ShareIcon,
  ShieldAlertIcon,
  ShieldPolicyIcon,
  ShieldProtectionIcon,
  ShipmentIcon,
  ShirtIcon,
  ShoppingBagIcon,
  SidebarIcon,
  SlidersIcon,
  SmsMessageIcon,
  SofaIcon,
  SparkleEmptyIcon,
  StarFavoriteIcon,
  StatusBlockedCancelledIcon,
  StatusErrorIcon,
  StatusInfoIcon,
  StatusSuccessIcon,
  StatusVerifiedSealIcon,
  StatusWarningIcon,
  StorefrontAwningIcon,
  TabletIcon,
  TeamUsersIcon,
  TreeViewIcon,
  TrendUpIcon,
  TrophyIcon,
  TruckIcon,
  UndoIcon,
  UploadImportIcon,
  UserInviteIcon,
  UserProfileIcon,
  WalletIcon,
  WarehouseIcon,
  WifiIcon,
  WishlistIcon,
  WrenchIcon,
  ChecklistVerifyIcon,
  type PictarelIcon,
  type PictarelIconProps,
} from '@pictarel/react'

export interface AppIconProps extends Omit<PictarelIconProps, 'strokeWidth'> {
  /** Heavier stroke weight for glyphs that allow it in @pictarel/react. */
  bold?: boolean
  /** Accepted for call-site compatibility and ignored so Pictarel geometry stays intact. */
  strokeWidth?: string | number
}

export type AppIcon = ComponentType<AppIconProps>

function wrapIcon<P extends PictarelIconProps>(
  Icon: PictarelIcon<P>,
  supportsBold = false,
): AppIcon {
  const Wrapped = ({ strokeWidth: _ignored, bold, ...rest }: AppIconProps) => {
    void _ignored
    if (supportsBold && bold) {
      return <Icon {...({ ...rest, bold: true } as unknown as P)} />
    }
    return <Icon {...(rest as unknown as P)} />
  }
  Wrapped.displayName = `Pictarel(${Icon.displayName || Icon.name || 'Icon'})`
  return Wrapped
}

// Core & navigation
export const Home = wrapIcon(HomeIcon)
export const Search = wrapIcon(PictarelSearchIcon)
export const SearchIcon = Search
export const SearchX = wrapIcon(FilterResetIcon)
export const Menu = wrapIcon(MenuListIcon)
export const X = wrapIcon(CloseXIcon, true)
export const XIcon = X
export const Check = wrapIcon(PictarelCheckIcon, true)
export const CheckIcon = Check
export const CheckCheck = wrapIcon(CheckDoubleIcon)
export const CheckCircle2 = wrapIcon(StatusSuccessIcon)
export const Plus = wrapIcon(PlusAddIcon, true)
export const PlusCircle = wrapIcon(PlusAddIcon, true)
export const Minus = wrapIcon(MinusRemoveIcon, true)
export const MinusIcon = Minus
export const ArrowLeft = wrapIcon(ArrowLeftIcon)
export const ArrowRight = wrapIcon(ArrowRightIcon)
export const ArrowUpRight = wrapIcon(ArrowExternalIcon)
export const ExternalLink = wrapIcon(ArrowExternalIcon)
export const ArrowDownLeft = wrapIcon(ArrowDownIcon)
export const ArrowUpDown = wrapIcon(ChevronSortIcon)
export const ChevronLeft = wrapIcon(PictarelChevronLeftIcon)
export const ChevronLeftIcon = ChevronLeft
export const ChevronRight = wrapIcon(PictarelChevronRightIcon)
export const ChevronRightIcon = ChevronRight
export const ChevronDown = wrapIcon(PictarelChevronDownIcon)
export const ChevronDownIcon = ChevronDown
export const ChevronUp = wrapIcon(PictarelChevronUpIcon)
export const ChevronUpIcon = ChevronUp
export const MoreHorizontal = wrapIcon(MoreOverflowIcon)
export const MoreHorizontalIcon = MoreHorizontal
export const GripVerticalIcon = wrapIcon(DragHandleIcon)
export const PanelLeftIcon = wrapIcon(SidebarIcon)
export const LayoutDashboard = wrapIcon(DashboardHomeIcon)
export const LayoutGrid = wrapIcon(GridViewIcon)
export const Compass = wrapIcon(CompassIcon)
export const Loader2 = wrapIcon(LoadingSpinnerIcon)
export const Loader2Icon = Loader2
export const RefreshCw = wrapIcon(RefreshSyncIcon)
export const RotateCcw = wrapIcon(RefreshSyncCcwIcon)
export const Undo2 = wrapIcon(UndoIcon)
export const Copy = wrapIcon(CopyIcon)
export const Save = wrapIcon(SaveIcon)
export const Pencil = wrapIcon(EditPencilIcon)
export const Trash2 = wrapIcon(DeleteTrashIcon)
export const Upload = wrapIcon(UploadImportIcon)
export const CircleIcon = wrapIcon(RadioChoiceIcon)
export const Eye = wrapIcon(EyeShowIcon)
export const EyeOff = wrapIcon(EyeHideIcon)
export const Sliders = wrapIcon(SlidersIcon)
export const Filter = wrapIcon(FilterIcon)

// Commerce, escrow & payments
export const ShoppingBag = wrapIcon(ShoppingBagIcon)
export const ShoppingCart = wrapIcon(CartIcon)
export const ShoppingBasket = wrapIcon(CartIcon)
export const Store = wrapIcon(MerchantStoreIcon)
export const StorefrontAwning = wrapIcon(StorefrontAwningIcon)
export const Tag = wrapIcon(PriceTagIcon)
export const Wallet = wrapIcon(WalletIcon)
export const Banknote = wrapIcon(BanknoteCashIcon)
export const CreditCard = wrapIcon(CreditCardIcon)
export const KeyRound = wrapIcon(PasswordPinIcon)
export const KeyEscrow = wrapIcon(KeyEscrowIcon)
export const MobileMoney = wrapIcon(MobileMoneyIcon)
export const Handshake = wrapIcon(ContractSignIcon)
export const Package = wrapIcon(ShipmentIcon)
export const PackageCheck = wrapIcon(ChecklistVerifyIcon)
export const PackageOpen = wrapIcon(ArchiveBoxIcon)
export const PackagePlus = wrapIcon(FileAddIcon)
export const Truck = wrapIcon(TruckIcon)
export const Warehouse = wrapIcon(WarehouseIcon)
export const Barcode = wrapIcon(BarcodeIcon)
export const Plane = wrapIcon(AirplaneIcon)
export const Printer = wrapIcon(PrintIcon)
export const TrendingUp = wrapIcon(TrendUpIcon)
export const Building2 = wrapIcon(OrganizationBuildingIcon)
export const FolderTree = wrapIcon(TreeViewIcon)
export const ScrollText = wrapIcon(DocumentFileIcon)

// Trust, communication & users
export const Shield = wrapIcon(ShieldPolicyIcon)
export const ShieldCheck = wrapIcon(ShieldProtectionIcon)
export const ShieldAlert = wrapIcon(ShieldAlertIcon)
export const BadgeCheck = wrapIcon(StatusVerifiedSealIcon)
export const Award = wrapIcon(TrophyIcon)
export const Lock = wrapIcon(LockIcon)
export const AlertCircle = wrapIcon(StatusErrorIcon)
export const AlertTriangle = wrapIcon(StatusWarningIcon)
export const Info = wrapIcon(StatusInfoIcon)
export const Ban = wrapIcon(StatusBlockedCancelledIcon)
export const Flag = wrapIcon(FlagReportIcon)
export const Scale = wrapIcon(ReviewScaleIcon)
export const MessageSquare = wrapIcon(SmsMessageIcon)
export const Send = wrapIcon(SendDispatchIcon)
export const Share = wrapIcon(ShareIcon)
export const Mail = wrapIcon(MailEnvelopeIcon)
export const Phone = wrapIcon(PhoneIcon)
export const Bell = wrapIcon(BellNotificationsIcon)
export const BellOff = wrapIcon(BellOffIcon)
export const Heart = wrapIcon(HeartOrganIcon)
export const Star = wrapIcon(StarFavoriteIcon)
export const User = wrapIcon(UserProfileIcon)
export const User2 = wrapIcon(UserProfileIcon)
export const Users = wrapIcon(TeamUsersIcon)
export const UserPlus = wrapIcon(UserInviteIcon)
export const LogOut = wrapIcon(LogoutIcon)
export const MapPin = wrapIcon(LocationPinIcon)
export const Globe2 = wrapIcon(GlobeLanguageIcon)
export const Clock = wrapIcon(ClockTimeIcon)
export const History = wrapIcon(JournalHistoryIcon)
export const Wifi = wrapIcon(WifiIcon)
export const WifiOff = wrapIcon(CloudOfflineIcon)
export const Zap = wrapIcon(BoltQuickActionIcon)
export const Rocket = wrapIcon(LaunchRocketIcon)

// Categories & media
export const Cpu = wrapIcon(CpuIcon)
export const Smartphone = wrapIcon(PhoneIcon)
export const Tablet = wrapIcon(TabletIcon)
export const Shirt = wrapIcon(ShirtIcon)
export const Armchair = wrapIcon(SofaIcon)
export const Car = wrapIcon(CarIcon)
export const Sparkles = wrapIcon(SparkleEmptyIcon)
export const Baby = wrapIcon(BackpackIcon)
export const Dumbbell = wrapIcon(DumbbellIcon)
export const AppleFruit = wrapIcon(AppleFruitIcon)
export const Wrench = wrapIcon(WrenchIcon)
export const Camera = wrapIcon(CameraMediaIcon)
export const ImagePlus = wrapIcon(ImageIcon)
export const Laptop = wrapIcon(LaptopIcon)
export const Sprout = wrapIcon(SeedlingIcon)

// Direct semantic aliases used across the redesigned storefront
export {
  AirplaneIcon,
  AppleFruitIcon,
  ArchiveBoxIcon,
  ArrowDownIcon,
  ArrowExternalIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  BackpackIcon,
  BanknoteCashIcon,
  BarcodeIcon,
  BellNotificationsIcon,
  BellOffIcon,
  BoltQuickActionIcon,
  BookmarkIcon,
  CameraMediaIcon,
  CarIcon,
  CartIcon,
  CheckDoubleIcon,
  ChecklistVerifyIcon,
  ChevronSortIcon,
  ClockTimeIcon,
  CommentAddIcon,
  CloseXIcon,
  CloudOfflineIcon,
  CompassIcon,
  ContractSignIcon,
  CopyIcon,
  CpuIcon,
  CreditCardIcon,
  DashboardHomeIcon,
  DeleteTrashIcon,
  DocumentFileIcon,
  DragHandleIcon,
  DumbbellIcon,
  EditPencilIcon,
  EyeHideIcon,
  EyeShowIcon,
  FileAddIcon,
  FilterIcon,
  FeePercentIcon,
  FilterResetIcon,
  FlagReportIcon,
  GlobeLanguageIcon,
  GridViewIcon,
  HeartOrganIcon,
  HomeIcon,
  ImageIcon,
  JournalHistoryIcon,
  KeyEscrowIcon,
  LaptopIcon,
  LaunchRocketIcon,
  LoadingSpinnerIcon,
  LocationPinIcon,
  LockIcon,
  LogoutIcon,
  MailEnvelopeIcon,
  MenuListIcon,
  MerchantStoreIcon,
  MinusRemoveIcon,
  MobileMoneyIcon,
  MoreOverflowIcon,
  OrganizationBuildingIcon,
  PasswordPinIcon,
  PhoneIcon,
  PictarelCheckIcon,
  PictarelChevronDownIcon,
  PictarelChevronLeftIcon,
  PictarelChevronRightIcon,
  PictarelChevronUpIcon,
  PictarelSearchIcon,
  PlusAddIcon,
  PriceTagIcon,
  PrintIcon,
  RadioChoiceIcon,
  RefreshSyncCcwIcon,
  RefreshSyncIcon,
  ReviewScaleIcon,
  SaveIcon,
  SeedlingIcon,
  SendDispatchIcon,
  ShieldAlertIcon,
  ShieldPolicyIcon,
  ShieldProtectionIcon,
  ShipmentIcon,
  ShirtIcon,
  ShoppingBagIcon,
  SidebarIcon,
  SlidersIcon,
  SmsMessageIcon,
  SofaIcon,
  SparkleEmptyIcon,
  StarFavoriteIcon,
  StatusBlockedCancelledIcon,
  StatusErrorIcon,
  StatusInfoIcon,
  StatusSuccessIcon,
  StatusVerifiedSealIcon,
  StatusWarningIcon,
  StorefrontAwningIcon,
  TabletIcon,
  TeamUsersIcon,
  TreeViewIcon,
  TrendUpIcon,
  TrophyIcon,
  TruckIcon,
  UploadImportIcon,
  UserInviteIcon,
  UserProfileIcon,
  WalletIcon,
  WarehouseIcon,
  WifiIcon,
  WishlistIcon,
  WrenchIcon,
}
