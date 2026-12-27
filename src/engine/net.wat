;; GNU Backgammon's one-hidden-layer net (lib/neuralnet.c, lib/sigmoid.h) with WebAssembly SIMD, in float32 like gnubg.
;; Rebuild net.wasm.ts after editing: node scripts/build-net-wasm.mjs
;;
;; Fixed memory map (bytes); net.ts puts the weights from 4096 on.
;;   0     sigmoid table, 101 floats: exp(k/10)/10
;;   512   hidden layer, up to 128 floats
;;   1024  output sums / outputs, 8 floats
;;   1088  inputs, up to 250 floats
(module
  (memory (export "memory") 1)

  ;; gnubg's piecewise-linear 1/(1+e^x), four values at a time, from $at in place; $n is a multiple of 4.
  (func $sigmoid (param $at i32) (param $n i32) (param $k f32)
    (local $end i32) (local $x v128) (local $ax v128) (local $x1 v128) (local $i v128) (local $e v128) (local $r v128)
    (local.set $end (i32.add (local.get $at) (i32.shl (local.get $n) (i32.const 2))))
    (loop $next
      (local.set $x (f32x4.mul (v128.load (local.get $at)) (f32x4.splat (local.get $k))))
      (local.set $ax (f32x4.abs (local.get $x)))
      (local.set $x1 (f32x4.mul (f32x4.min (local.get $ax) (v128.const f32x4 10 10 10 10)) (v128.const f32x4 10 10 10 10)))
      (local.set $i (i32x4.trunc_sat_f32x4_s (local.get $x1)))
      (local.set $e (f32x4.splat (f32.load (i32.shl (i32x4.extract_lane 0 (local.get $i)) (i32.const 2)))))
      (local.set $e (f32x4.replace_lane 1 (local.get $e) (f32.load (i32.shl (i32x4.extract_lane 1 (local.get $i)) (i32.const 2)))))
      (local.set $e (f32x4.replace_lane 2 (local.get $e) (f32.load (i32.shl (i32x4.extract_lane 2 (local.get $i)) (i32.const 2)))))
      (local.set $e (f32x4.replace_lane 3 (local.get $e) (f32.load (i32.shl (i32x4.extract_lane 3 (local.get $i)) (i32.const 2)))))
      ;; r = 1 / (1 + e * (10 - i + x1)), or the constant gnubg uses from |x| = 10 on
      (local.set $r (f32x4.div (v128.const f32x4 1 1 1 1)
        (f32x4.add (v128.const f32x4 1 1 1 1)
          (f32x4.mul (local.get $e)
            (f32x4.add (f32x4.sub (v128.const f32x4 10 10 10 10) (f32x4.convert_i32x4_s (local.get $i))) (local.get $x1))))))
      (local.set $r (v128.bitselect (local.get $r) (v128.const f32x4 5.0172128e-05 5.0172128e-05 5.0172128e-05 5.0172128e-05)
        (f32x4.lt (local.get $ax) (v128.const f32x4 10 10 10 10))))
      (v128.store (local.get $at)
        (v128.bitselect (f32x4.sub (v128.const f32x4 1 1 1 1) (local.get $r)) (local.get $r)
          (f32x4.lt (local.get $x) (v128.const f32x4 0 0 0 0))))
      (local.set $at (i32.add (local.get $at) (i32.const 16)))
      (br_if $next (i32.lt_u (local.get $at) (local.get $end)))))

  ;; $nHid is a multiple of 4; there are always 5 outputs.
  (func (export "run")
    (param $nIn i32) (param $nHid i32) (param $hw i32) (param $ht i32) (param $ow i32) (param $ot i32)
    (param $betaH f32) (param $betaO f32)
    (local $i i32) (local $j i32) (local $bytes i32) (local $v f32) (local $vv v128) (local $sum v128) (local $o i32)
    (local.set $bytes (i32.shl (local.get $nHid) (i32.const 2)))
    (memory.copy (i32.const 512) (local.get $ht) (local.get $bytes))

    (loop $inputs
      (local.set $v (f32.load (i32.add (i32.const 1088) (i32.shl (local.get $i) (i32.const 2)))))
      (if (f32.ne (local.get $v) (f32.const 0))
        (then
          (local.set $vv (f32x4.splat (local.get $v)))
          (local.set $j (i32.const 0))
          (loop $hidden
            (v128.store offset=512 (local.get $j)
              (f32x4.add (v128.load offset=512 (local.get $j))
                (f32x4.mul (v128.load (i32.add (local.get $hw) (local.get $j))) (local.get $vv))))
            (local.set $j (i32.add (local.get $j) (i32.const 16)))
            (br_if $hidden (i32.lt_u (local.get $j) (local.get $bytes))))))
      (local.set $hw (i32.add (local.get $hw) (local.get $bytes)))
      (local.set $i (i32.add (local.get $i) (i32.const 1)))
      (br_if $inputs (i32.lt_u (local.get $i) (local.get $nIn))))

    (call $sigmoid (i32.const 512) (local.get $nHid) (f32.neg (local.get $betaH)))

    (loop $outputs
      (local.set $sum (v128.const f32x4 0 0 0 0))
      (local.set $j (i32.const 0))
      (loop $dot
        (local.set $sum (f32x4.add (local.get $sum)
          (f32x4.mul (v128.load offset=512 (local.get $j)) (v128.load (i32.add (local.get $ow) (local.get $j))))))
        (local.set $j (i32.add (local.get $j) (i32.const 16)))
        (br_if $dot (i32.lt_u (local.get $j) (local.get $bytes))))
      (f32.store offset=1024 (i32.shl (local.get $o) (i32.const 2))
        (f32.add (f32.load (i32.add (local.get $ot) (i32.shl (local.get $o) (i32.const 2))))
          (f32.add
            (f32.add (f32x4.extract_lane 0 (local.get $sum)) (f32x4.extract_lane 1 (local.get $sum)))
            (f32.add (f32x4.extract_lane 2 (local.get $sum)) (f32x4.extract_lane 3 (local.get $sum))))))
      (local.set $ow (i32.add (local.get $ow) (local.get $bytes)))
      (local.set $o (i32.add (local.get $o) (i32.const 1)))
      (br_if $outputs (i32.lt_u (local.get $o) (i32.const 5))))

    (call $sigmoid (i32.const 1024) (i32.const 8) (f32.neg (local.get $betaO)))))
