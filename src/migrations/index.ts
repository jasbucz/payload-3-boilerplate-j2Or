import * as migration_20241125_222020_initial from './20241125_222020_initial'
import * as migration_20241214_124128 from './20241214_124128'
import * as migration_20260222_003500_payload_3_77_compat from './20260222_003500_payload_3_77_compat'
import * as migration_20260728_181752_add_logo_cloud_grid_block from './20260728_181752_add_logo_cloud_grid_block'
import * as migration_20261020_134910_payload_3_91_compat from './20261020_134910_payload_3_91_compat'
import * as migration_20261120_162228_add_page_theme from './20261120_162228_add_page_theme'
import * as migration_20261125_084214_users_api_key from './20261125_084214_users_api_key'
import * as migration_20261207_120000_search_category_id from './20261207_120000_search_category_id'

export const migrations = [
  {
    up: migration_20241125_222020_initial.up,
    down: migration_20241125_222020_initial.down,
    name: '20241125_222020_initial',
  },
  {
    up: migration_20241214_124128.up,
    down: migration_20241214_124128.down,
    name: '20241214_124128',
  },
  {
    up: migration_20260222_003500_payload_3_77_compat.up,
    down: migration_20260222_003500_payload_3_77_compat.down,
    name: '20260222_003500_payload_3_77_compat',
  },
  {
    up: migration_20260728_181752_add_logo_cloud_grid_block.up,
    down: migration_20260728_181752_add_logo_cloud_grid_block.down,
    name: '20260728_181752_add_logo_cloud_grid_block',
  },
  {
    up: migration_20261020_134910_payload_3_91_compat.up,
    down: migration_20261020_134910_payload_3_91_compat.down,
    name: '20261020_134910_payload_3_91_compat',
  },
  {
    up: migration_20261120_162228_add_page_theme.up,
    down: migration_20261120_162228_add_page_theme.down,
    name: '20261120_162228_add_page_theme',
  },
  {
    up: migration_20261125_084214_users_api_key.up,
    down: migration_20261125_084214_users_api_key.down,
    name: '20261125_084214_users_api_key',
  },
  {
    up: migration_20261207_120000_search_category_id.up,
    down: migration_20261207_120000_search_category_id.down,
    name: '20261207_120000_search_category_id',
  },
]
